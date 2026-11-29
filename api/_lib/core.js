// LawAid AI — purchase & access core. Runs on Vercel serverless functions (Node 18+)
// and in the local test server. No database: Stripe is the system of record.
//
// Flow:
//   POST /api/checkout  -> creates a Stripe Checkout Session (one-time payment, no subscription) with a
//                          random access code in its metadata (also printed on the Stripe invoice/receipt).
//                          product 'lawaid-ai' ($49) — refused if that email already owns it — or, only when
//                          MIND_MASTERY_ENROLL=on, 'mind-mastery' ($197, no credit) after a verified LawAid purchase.
//   POST /api/verify    -> after redirect back, retrieves the session from Stripe, checks it is a paid
//                          purchase of that product at the expected amount, returns a signed access pass.
//   POST /api/restore   -> email + access code -> finds the paid session in Stripe -> access pass.
//   POST /api/session   -> checks an access pass signature (cheap, no Stripe call).
//
// Required env:
//   STRIPE_SECRET_KEY    sk_/rk_ key. Restricted key needs: Checkout Sessions read+write.
//   ACCESS_TOKEN_SECRET  long random string used to sign access passes.
// Optional env:
//   STRIPE_MODE          'test' (default) or 'live'. Live keys are refused unless this is 'live'.
//   APP_URL              canonical site URL for Stripe redirects (defaults to the request origin).
//   PRICE_CENTS          LawAid AI price, defaults to 4900 ($49). PRICE_CURRENCY defaults to 'usd'.
//   LEGACY_PRICE_CENTS   comma list of earlier LawAid TEST prices still honoured for restore (default 999,4999).
//   MIND_MASTERY_CENTS   defaults to 19700 ($197, no purchase credit).
//   MIND_MASTERY_ENROLL  must be 'on' to offer the cross-product Mind Mastery checkout at all (default off
//                        until qualified); MIND_MASTERY_LIVE must also be 'on' to sell it in live mode.

import crypto from 'node:crypto';

export const APP_TAG = 'lawaid';
const STRIPE_API = 'https://api.stripe.com/v1';

export function config(env = process.env) {
  return {
    key: env.STRIPE_SECRET_KEY || '',
    secret: env.ACCESS_TOKEN_SECRET || '',
    mode: env.STRIPE_MODE === 'live' ? 'live' : 'test',
    appUrl: (env.APP_URL || '').replace(/\/$/, ''),
    price: Number(env.PRICE_CENTS || 4900),
    legacyPrices: String(env.LEGACY_PRICE_CENTS ?? '999,4999')
      .split(',')
      .map((x) => Number(x.trim()))
      .filter((n) => Number.isInteger(n) && n > 0),
    currency: (env.PRICE_CURRENCY || 'usd').toLowerCase(),
    productName: env.PRODUCT_NAME || 'LawAid AI — Lifetime Access',
    mindMasteryPrice: Number(env.MIND_MASTERY_CENTS || 19700),
    mindMasteryLive: env.MIND_MASTERY_LIVE === 'on',
    mindMasteryEnroll: env.MIND_MASTERY_ENROLL === 'on',
  };
}

export class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function assertConfigured(cfg) {
  if (!cfg.key || !cfg.secret) throw new HttpError(503, 'Payments are not available right now. Please try again later.', 'not_configured');
  const isLiveKey = /^(sk|rk)_live_/.test(cfg.key);
  if (isLiveKey && cfg.mode !== 'live') throw new HttpError(503, 'Payments are not available right now.', 'live_key_refused');
}

// ---------- Stripe REST (no SDK: smaller, fewer dependencies) ----------

function form(obj, prefix = '', out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === 'object') form(v, key, out);
    else out.append(key, String(v));
  }
  return out;
}

export async function stripe(cfg, method, path, params, fetchImpl = fetch) {
  const url = new URL(STRIPE_API + path);
  const init = { method, headers: { Authorization: `Bearer ${cfg.key}`, 'Stripe-Version': '2024-06-20' } };
  if (params && method === 'GET') url.search = form(params).toString();
  else if (params) {
    init.body = form(params).toString();
    init.headers['Content-Type'] = 'application/x-www-form-urlencoded';
  }
  const res = await fetchImpl(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `Stripe error ${res.status}`;
    const err = new HttpError(res.status === 404 ? 404 : 502, msg, data?.error?.code || 'stripe_error');
    err.stripeStatus = res.status;
    throw err;
  }
  return data;
}

// ---------- Access codes & signed passes ----------

const B32 = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I to avoid confusion

export function newAccessCode(rand = crypto.randomBytes) {
  const bytes = rand(12);
  let s = '';
  for (let i = 0; i < 12; i++) s += B32[bytes[i] % 32];
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

export function normalizeCode(code) {
  const s = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length !== 12) return '';
  return `${s.slice(0, 4)}-${s.slice(4, 8)}-${s.slice(8, 12)}`;
}

const b64u = (buf) => Buffer.from(buf).toString('base64url');
const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest();
const emailHash = (email) => crypto.createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex').slice(0, 16);

export const PRODUCTS = { LAWAID: 'lawaid-ai', MIND_MASTERY: 'mind-mastery' };

export function signPass(cfg, { sessionId, email, product = PRODUCTS.LAWAID }, now = Date.now()) {
  const payload = b64u(JSON.stringify({ v: 1, sid: sessionId, em: emailHash(email), mode: cfg.mode, p: product, iat: Math.floor(now / 1000) }));
  return `${payload}.${b64u(hmac(cfg.secret, payload))}`;
}

export function verifyPass(cfg, token) {
  if (typeof token !== 'string' || token.length > 2000) return null;
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return null;
  const expected = hmac(cfg.secret, payload);
  const given = Buffer.from(sig, 'base64url');
  if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) return null;
  try {
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (p.v !== 1 || p.mode !== cfg.mode || typeof p.sid !== 'string') return null;
    return { ...p, p: p.p || PRODUCTS.LAWAID };
  } catch {
    return null;
  }
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

const productOf = (s) => s?.metadata?.product || PRODUCTS.LAWAID;
const lawaidPrices = (cfg) => [cfg.price, ...cfg.legacyPrices];

/** Is this Checkout Session a genuine, paid purchase of its product at the expected amount? */
export function isValidPurchase(cfg, s, product = PRODUCTS.LAWAID) {
  const base =
    !!s &&
    s.object === 'checkout.session' &&
    s.mode === 'payment' &&
    s.payment_status === 'paid' &&
    s.metadata?.app === APP_TAG &&
    typeof s.metadata?.access_code === 'string' &&
    String(s.currency).toLowerCase() === cfg.currency &&
    s.livemode === (cfg.mode === 'live') &&
    productOf(s) === product;
  if (!base) return false;
  if (product === PRODUCTS.LAWAID) return lawaidPrices(cfg).includes(s.amount_total);
  if (product === PRODUCTS.MIND_MASTERY) {
    return s.amount_total === cfg.mindMasteryPrice && typeof s.metadata.linked_session === 'string';
  }
  return false;
}

// ---------- Handlers ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SESSION_RE = /^cs_(test|live)_[A-Za-z0-9]+$/;

async function getSession(cfg, id, fetchImpl) {
  try {
    return await stripe(cfg, 'GET', `/checkout/sessions/${id}`, null, fetchImpl);
  } catch (e) {
    if (e.status === 404) throw new HttpError(404, 'We could not find that purchase.', 'not_found');
    throw e;
  }
}

function baseUrl(cfg, origin) {
  const base = cfg.appUrl || origin;
  if (!/^https?:\/\//.test(base || '')) throw new HttpError(400, 'Unknown site address.', 'bad_origin');
  return base;
}

/** Paid Checkout Sessions for an email (exact and lower-case), filtered to a product. */
async function listPaidForEmail(cfg, email, product, fetchImpl) {
  const found = [];
  for (const variant of new Set([email, email.toLowerCase()])) {
    const list = await stripe(cfg, 'GET', '/checkout/sessions', { limit: 100, customer_details: { email: variant } }, fetchImpl);
    found.push(...(list.data || []).filter((x) => !product || isValidPurchase(cfg, x, product)));
  }
  return found;
}

async function findPaidPurchase(cfg, email, product, fetchImpl) {
  return (await listPaidForEmail(cfg, email, product, fetchImpl))[0] || null;
}

export async function createCheckout(cfg, { origin, email, product = PRODUCTS.LAWAID, token }, fetchImpl) {
  assertConfigured(cfg);
  if (product === PRODUCTS.MIND_MASTERY) return createMindMasteryCheckout(cfg, { origin, token }, fetchImpl);
  if (product !== PRODUCTS.LAWAID) throw new HttpError(400, 'Unknown product.', 'bad_product');
  const base = baseUrl(cfg, origin);
  const cleanEmail = typeof email === 'string' ? email.trim() : '';
  if (!EMAIL_RE.test(cleanEmail) || cleanEmail.length > 200) throw new HttpError(400, 'Please enter the email address for your receipt.', 'bad_email');
  // Duplicate purchase prevention: one LawAid AI purchase per email. Stripe locks the checkout to this email.
  if (await findPaidPurchase(cfg, cleanEmail, PRODUCTS.LAWAID, fetchImpl))
    throw new HttpError(409, 'You already own LawAid AI with this email. Use Restore purchase with your access code.', 'already_purchased');
  const code = newAccessCode();
  const s = await stripe(
    cfg,
    'POST',
    '/checkout/sessions',
    {
      mode: 'payment',
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: cfg.currency,
            unit_amount: cfg.price,
            product_data: { name: cfg.productName, description: 'One-time purchase. Yours to keep on your devices. No subscription, no recurring fees.' },
          },
        },
      },
      customer_email: cleanEmail,
      customer_creation: 'if_required',
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?checkout=cancelled`,
      metadata: { app: APP_TAG, product: PRODUCTS.LAWAID, access_code: code },
      payment_intent_data: { metadata: { app: APP_TAG, product: PRODUCTS.LAWAID, access_code: code }, description: cfg.productName },
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: 'Thank you for purchasing LawAid AI. Keep your access code to open LawAid AI on another device.',
          custom_fields: { 0: { name: 'Access code', value: code } },
          metadata: { app: APP_TAG, product: PRODUCTS.LAWAID },
        },
      },
      allow_promotion_codes: 'true',
    },
    fetchImpl,
  );
  return { url: s.url, id: s.id };
}

/** Mind Mastery ($197, no credit), offered after a verified, paid LawAid purchase; once per customer purchase.
 *  Disabled unless MIND_MASTERY_ENROLL=on, so LawAid AI's release never depends on Mind Mastery. */
async function createMindMasteryCheckout(cfg, { origin, token }, fetchImpl) {
  if (!cfg.mindMasteryEnroll) throw new HttpError(503, 'Mind Mastery enrollment is not open yet.', 'mm_not_available');
  if (cfg.mode === 'live' && !cfg.mindMasteryLive) throw new HttpError(503, 'Mind Mastery enrollment is not open yet.', 'mm_not_live');
  const pass = verifyPass(cfg, token);
  if (!pass || pass.p !== PRODUCTS.LAWAID) throw new HttpError(401, 'Please open LawAid AI on the device you purchased with.', 'invalid_pass');
  const original = await getSession(cfg, pass.sid, fetchImpl);
  if (!isValidPurchase(cfg, original, PRODUCTS.LAWAID)) throw new HttpError(403, 'Your LawAid AI purchase could not be verified.', 'invalid_purchase');
  const existing = await stripe(
    cfg,
    'GET',
    '/payment_intents/search',
    { query: `metadata['linked_session']:'${original.id}' AND status:'succeeded'`, limit: 1 },
    fetchImpl,
  );
  if (existing.data?.length) throw new HttpError(409, 'You are already enrolled in TRUFiT Mind Mastery.', 'already_enrolled');
  const amount = cfg.mindMasteryPrice;
  const code = newAccessCode();
  const base = baseUrl(cfg, origin);
  const email = original.customer_details?.email || original.customer_email || undefined;
  const money = (c) => `$${(c / 100).toFixed(2)}`;
  const meta = { app: APP_TAG, product: PRODUCTS.MIND_MASTERY, access_code: code, linked_session: original.id };
  const s = await stripe(
    cfg,
    'POST',
    '/checkout/sessions',
    {
      mode: 'payment',
      line_items: {
        0: {
          quantity: 1,
          price_data: {
            currency: cfg.currency,
            unit_amount: amount,
            product_data: {
              name: 'TRUFiT Mind Mastery — 30-Day Transformational Program',
              description: `One-time payment of ${money(cfg.mindMasteryPrice)}. No subscription.`,
            },
          },
        },
      },
      customer_email: email,
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?enroll=cancelled`,
      metadata: meta,
      payment_intent_data: { metadata: meta, description: 'TRUFiT Mind Mastery' },
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: 'Welcome to TRUFiT Mind Mastery.',
          custom_fields: { 0: { name: 'Enrollment code', value: code } },
          metadata: { app: APP_TAG, product: PRODUCTS.MIND_MASTERY },
        },
      },
    },
    fetchImpl,
  );
  return { url: s.url, id: s.id, amount };
}

export async function verifyCheckout(cfg, { sessionId }, fetchImpl) {
  assertConfigured(cfg);
  if (typeof sessionId !== 'string' || !SESSION_RE.test(sessionId)) throw new HttpError(400, 'That purchase link is not valid.', 'bad_session');
  const s = await getSession(cfg, sessionId, fetchImpl);
  if (s.status === 'open' || s.payment_status === 'unpaid') throw new HttpError(402, 'This payment has not completed yet.', 'unpaid');
  const product = productOf(s);
  if (!isValidPurchase(cfg, s, product)) throw new HttpError(403, 'This purchase could not be verified.', 'invalid_purchase');
  const email = s.customer_details?.email || s.customer_email || '';
  return { product, token: signPass(cfg, { sessionId: s.id, email, product }), code: s.metadata.access_code, email, amount: s.amount_total };
}

export async function restoreAccess(cfg, { email, code }, fetchImpl) {
  assertConfigured(cfg);
  const e = typeof email === 'string' ? email.trim() : '';
  const c = normalizeCode(code);
  if (!EMAIL_RE.test(e) || !c) throw new HttpError(400, 'Enter the email you used at checkout and your 12-character access code.', 'bad_input');
  const candidates = [];
  for (const variant of new Set([e, e.toLowerCase()])) {
    const list = await stripe(cfg, 'GET', '/checkout/sessions', { limit: 100, customer_details: { email: variant } }, fetchImpl);
    candidates.push(...(list.data || []));
  }
  const match = candidates.find((s) => isValidPurchase(cfg, s, PRODUCTS.LAWAID) && safeEqual(s.metadata.access_code, c));
  if (!match) throw new HttpError(404, 'We could not find a purchase with that email and access code.', 'no_match');
  // Also restore a Mind Mastery enrollment linked to this purchase.
  const mm = candidates.find((s) => isValidPurchase(cfg, s, PRODUCTS.MIND_MASTERY) && s.metadata.linked_session === match.id);
  const products = mm ? [{ product: PRODUCTS.MIND_MASTERY, token: signPass(cfg, { sessionId: mm.id, email: e, product: PRODUCTS.MIND_MASTERY }), code: mm.metadata.access_code }] : [];
  return { token: signPass(cfg, { sessionId: match.id, email: e }), code: c, email: e, amount: match.amount_total, products };
}

export function checkPass(cfg, { token }) {
  if (!cfg.secret) throw new HttpError(503, 'Not available.', 'not_configured');
  const p = verifyPass(cfg, token);
  if (!p) throw new HttpError(401, 'Access pass is not valid.', 'invalid_pass');
  return { ok: true, mode: p.mode, product: p.p, since: p.iat };
}

// ---------- tiny in-memory rate limiter (per warm instance; Stripe also rate-limits) ----------

const hits = new Map();
export function rateLimit(key, max = 20, windowMs = 60_000, now = Date.now()) {
  const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
  arr.push(now);
  hits.set(key, arr);
  if (hits.size > 5000) hits.clear();
  if (arr.length > max) throw new HttpError(429, 'Too many attempts. Please wait a minute and try again.', 'rate_limited');
}
