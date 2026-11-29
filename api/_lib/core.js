// LawAid AI — purchase & access core. Runs on Vercel serverless functions (Node 18+)
// and in the local test server. No database: Stripe is the system of record.
//
// Flow:
//   POST /api/checkout  -> creates a Stripe Checkout Session ($9.99 one-time) with a random
//                          access code in its metadata (also printed on the Stripe invoice/receipt).
//   POST /api/verify    -> after redirect back, retrieves the session from Stripe, checks it is
//                          a paid LawAid purchase for exactly $9.99 USD, returns a signed access pass.
//   POST /api/restore   -> email + access code -> finds the paid session in Stripe -> access pass.
//   POST /api/session   -> checks an access pass signature (cheap, no Stripe call).
//
// Required env:
//   STRIPE_SECRET_KEY    sk_/rk_ key. Restricted key needs: Checkout Sessions read+write.
//   ACCESS_TOKEN_SECRET  long random string used to sign access passes.
// Optional env:
//   STRIPE_MODE          'test' (default) or 'live'. Live keys are refused unless this is 'live'.
//   APP_URL              canonical site URL for Stripe redirects (defaults to the request origin).
//   PRICE_CENTS          defaults to 999. PRICE_CURRENCY defaults to 'usd'.

import crypto from 'node:crypto';

export const APP_TAG = 'lawaid';
const STRIPE_API = 'https://api.stripe.com/v1';

export function config(env = process.env) {
  return {
    key: env.STRIPE_SECRET_KEY || '',
    secret: env.ACCESS_TOKEN_SECRET || '',
    mode: env.STRIPE_MODE === 'live' ? 'live' : 'test',
    appUrl: (env.APP_URL || '').replace(/\/$/, ''),
    price: Number(env.PRICE_CENTS || 999),
    currency: (env.PRICE_CURRENCY || 'usd').toLowerCase(),
    productName: env.PRODUCT_NAME || 'LawAid AI — Lifetime Access',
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

export function signPass(cfg, { sessionId, email }, now = Date.now()) {
  const payload = b64u(JSON.stringify({ v: 1, sid: sessionId, em: emailHash(email), mode: cfg.mode, iat: Math.floor(now / 1000) }));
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
    return p;
  } catch {
    return null;
  }
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Is this Checkout Session a genuine, paid LawAid purchase at the configured price? */
export function isValidPurchase(cfg, s) {
  return (
    !!s &&
    s.object === 'checkout.session' &&
    s.mode === 'payment' &&
    s.payment_status === 'paid' &&
    s.metadata?.app === APP_TAG &&
    typeof s.metadata?.access_code === 'string' &&
    s.amount_total === cfg.price &&
    String(s.currency).toLowerCase() === cfg.currency &&
    s.livemode === (cfg.mode === 'live')
  );
}

// ---------- Handlers ----------

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function createCheckout(cfg, { origin, email }, fetchImpl) {
  assertConfigured(cfg);
  const base = cfg.appUrl || origin;
  if (!/^https?:\/\//.test(base || '')) throw new HttpError(400, 'Unknown site address.', 'bad_origin');
  const code = newAccessCode();
  const cleanEmail = typeof email === 'string' && EMAIL_RE.test(email.trim()) ? email.trim() : undefined;
  const s = await stripe(
    cfg,
    'POST',
    '/checkout/sessions',
    {
      mode: 'payment',
      line_items: { 0: { quantity: 1, price_data: { currency: cfg.currency, unit_amount: cfg.price, product_data: { name: cfg.productName, description: 'One-time purchase. Lifetime access on your devices. No subscription.' } } } },
      customer_email: cleanEmail,
      customer_creation: 'if_required',
      success_url: `${base}/?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/?checkout=cancelled`,
      metadata: { app: APP_TAG, access_code: code },
      payment_intent_data: { metadata: { app: APP_TAG, access_code: code }, description: cfg.productName },
      invoice_creation: {
        enabled: true,
        invoice_data: {
          description: 'Thank you for purchasing LawAid AI. Keep your access code to open LawAid AI on another device.',
          custom_fields: { 0: { name: 'Access code', value: code } },
          metadata: { app: APP_TAG },
        },
      },
      allow_promotion_codes: 'true',
    },
    fetchImpl,
  );
  return { url: s.url, id: s.id };
}

export async function verifyCheckout(cfg, { sessionId }, fetchImpl) {
  assertConfigured(cfg);
  if (typeof sessionId !== 'string' || !/^cs_(test|live)_[A-Za-z0-9]+$/.test(sessionId)) throw new HttpError(400, 'That purchase link is not valid.', 'bad_session');
  let s;
  try {
    s = await stripe(cfg, 'GET', `/checkout/sessions/${sessionId}`, null, fetchImpl);
  } catch (e) {
    if (e.status === 404) throw new HttpError(404, 'We could not find that purchase.', 'not_found');
    throw e;
  }
  if (s.status === 'open' || s.payment_status === 'unpaid') throw new HttpError(402, 'This payment has not completed yet.', 'unpaid');
  if (!isValidPurchase(cfg, s)) throw new HttpError(403, 'This purchase could not be verified.', 'invalid_purchase');
  const email = s.customer_details?.email || s.customer_email || '';
  return { token: signPass(cfg, { sessionId: s.id, email }), code: s.metadata.access_code, email };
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
  const match = candidates.find((s) => isValidPurchase(cfg, s) && safeEqual(s.metadata.access_code, c));
  if (!match) throw new HttpError(404, 'We could not find a purchase with that email and access code.', 'no_match');
  return { token: signPass(cfg, { sessionId: match.id, email: e }), code: c, email: e };
}

export function checkPass(cfg, { token }) {
  if (!cfg.secret) throw new HttpError(503, 'Not available.', 'not_configured');
  const p = verifyPass(cfg, token);
  if (!p) throw new HttpError(401, 'Access pass is not valid.', 'invalid_pass');
  return { ok: true, mode: p.mode, since: p.iat };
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
