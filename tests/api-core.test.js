import { describe, expect, it } from 'vitest';
import { PRODUCTS, signPass as sign2, checkPass, config, createCheckout, isValidPurchase, newAccessCode, normalizeCode, restoreAccess, signPass, verifyCheckout, verifyPass } from '../api/_lib/core.js';

const cfg = config({ STRIPE_SECRET_KEY: 'rk_test_dummy', ACCESS_TOKEN_SECRET: 'x'.repeat(48) });

function paidSession(over = {}) {
  return {
    id: 'cs_test_abc123',
    object: 'checkout.session',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    amount_total: 4900,
    currency: 'usd',
    livemode: false,
    metadata: { app: 'lawaid', access_code: 'ABCD-EFGH-JKLM' },
    customer_details: { email: 'Pat@Example.com' },
    ...over,
  };
}

function fakeFetch(routes) {
  const calls = [];
  const fn = async (url, init) => {
    const u = new URL(url);
    calls.push({ path: u.pathname, search: u.search, init });
    for (const [match, respond] of routes) {
      if (u.pathname.startsWith(match)) {
        const { status = 200, body } = respond(u, init);
        return { ok: status < 400, status, json: async () => body };
      }
    }
    return { ok: false, status: 404, json: async () => ({ error: { message: 'No such thing' } }) };
  };
  fn.calls = calls;
  return fn;
}

describe('access codes and passes', () => {
  it('makes readable 12-character codes', () => {
    const c = newAccessCode();
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    expect(normalizeCode(' abcd efgh-jklm ')).toBe('ABCD-EFGH-JKLM');
    expect(normalizeCode('short')).toBe('');
  });
  it('signs and verifies passes; rejects tampering and other modes', () => {
    const t = signPass(cfg, { sessionId: 'cs_test_1', email: 'a@b.co' });
    expect(verifyPass(cfg, t)?.sid).toBe('cs_test_1');
    const [p, s] = t.split('.');
    const forged = Buffer.from(JSON.stringify({ v: 1, sid: 'cs_test_2', em: 'x', mode: 'test', iat: 1 })).toString('base64url');
    expect(verifyPass(cfg, `${forged}.${s}`)).toBeNull();
    expect(verifyPass(cfg, `${p}.${s}x`)).toBeNull();
    expect(verifyPass({ ...cfg, secret: 'other'.repeat(10) }, t)).toBeNull();
    expect(verifyPass({ ...cfg, mode: 'live' }, t)).toBeNull();
    expect(verifyPass(cfg, 'garbage')).toBeNull();
    expect(() => checkPass(cfg, { token: 'nope' })).toThrow(/not valid/);
    expect(checkPass(cfg, { token: t }).ok).toBe(true);
  });
});

describe('purchase validation', () => {
  it('accepts only paid $49 LawAid sessions in the right mode', () => {
    expect(isValidPurchase(cfg, paidSession())).toBe(true);
    expect(isValidPurchase(cfg, paidSession({ payment_status: 'unpaid' }))).toBe(false);
    expect(isValidPurchase(cfg, paidSession({ amount_total: 100 }))).toBe(false);
    expect(isValidPurchase(cfg, paidSession({ currency: 'eur' }))).toBe(false);
    expect(isValidPurchase(cfg, paidSession({ metadata: { app: 'other', access_code: 'X' } }))).toBe(false);
    expect(isValidPurchase(cfg, paidSession({ livemode: true }))).toBe(false);
    expect(isValidPurchase(cfg, paidSession({ mode: 'subscription' }))).toBe(false);
  });
});

describe('checkout', () => {
  it('refuses when not configured, and refuses live keys in test mode', async () => {
    await expect(createCheckout(config({}), { origin: 'https://x.test' })).rejects.toMatchObject({ status: 503 });
    await expect(createCheckout({ ...cfg, key: 'sk_live_123' }, { origin: 'https://x.test' })).rejects.toMatchObject({ code: 'live_key_refused' });
  });
  it('creates a $49 one-time session with an access code and redirect URLs', async () => {
    const f = fakeFetch([['/v1/checkout/sessions', (_u, init) => (init.method === 'GET' ? { body: { data: [] } } : { body: { id: 'cs_test_new', url: 'https://checkout.stripe.com/c/pay/cs_test_new', _sent: init.body } })]]);
    const r = await createCheckout(cfg, { origin: 'https://app.test', email: 'pat@example.com' }, f);
    expect(r.url).toContain('checkout.stripe.com');
    const sent = new URLSearchParams(f.calls.at(-1).init.body);
    expect(sent.get('mode')).toBe('payment');
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('4900');
    expect(sent.get('mode')).not.toBe('subscription');
    expect(sent.get('metadata[product]')).toBe('lawaid-ai');
    expect(sent.get('line_items[0][price_data][currency]')).toBe('usd');
    expect(sent.get('metadata[app]')).toBe('lawaid');
    expect(sent.get('metadata[access_code]')).toMatch(/^.{4}-.{4}-.{4}$/);
    expect(sent.get('invoice_creation[invoice_data][custom_fields][0][value]')).toBe(sent.get('metadata[access_code]'));
    expect(sent.get('success_url')).toBe('https://app.test/?session_id={CHECKOUT_SESSION_ID}');
    expect(sent.get('customer_email')).toBe('pat@example.com');
    expect(f.calls.at(-1).init.headers.Authorization).toBe('Bearer rk_test_dummy');
  });
  it('prefers APP_URL over the request origin', async () => {
    const f = fakeFetch([['/v1/checkout/sessions', (_u, init) => (init.method === 'GET' ? { body: { data: [] } } : { body: { id: 'cs_test_x', url: 'u' } })]]);
    await createCheckout({ ...cfg, appUrl: 'https://lawaid.example' }, { origin: 'https://evil.test', email: 'new@example.com' }, f);
    expect(new URLSearchParams(f.calls.at(-1).init.body).get('cancel_url')).toBe('https://lawaid.example/?checkout=cancelled');
  });
});

describe('verify and restore', () => {
  it('verifies a paid session and returns a pass + code', async () => {
    const f = fakeFetch([['/v1/checkout/sessions/cs_test_abc123', () => ({ body: paidSession() })]]);
    const r = await verifyCheckout(cfg, { sessionId: 'cs_test_abc123' }, f);
    expect(r.code).toBe('ABCD-EFGH-JKLM');
    expect(verifyPass(cfg, r.token)?.sid).toBe('cs_test_abc123');
  });
  it('rejects malformed ids, unpaid and tampered sessions', async () => {
    await expect(verifyCheckout(cfg, { sessionId: '../../customers' })).rejects.toMatchObject({ status: 400 });
    const unpaid = fakeFetch([['/v1/checkout/sessions/', () => ({ body: paidSession({ status: 'open', payment_status: 'unpaid' }) })]]);
    await expect(verifyCheckout(cfg, { sessionId: 'cs_test_abc123' }, unpaid)).rejects.toMatchObject({ status: 402 });
    const cheap = fakeFetch([['/v1/checkout/sessions/', () => ({ body: paidSession({ amount_total: 1 }) })]]);
    await expect(verifyCheckout(cfg, { sessionId: 'cs_test_abc123' }, cheap)).rejects.toMatchObject({ status: 403 });
    const missing = fakeFetch([]);
    await expect(verifyCheckout(cfg, { sessionId: 'cs_test_abc123' }, missing)).rejects.toMatchObject({ status: 404 });
  });
  it('restores with email + code, case-insensitively, and refuses wrong codes', async () => {
    const f = fakeFetch([['/v1/checkout/sessions', (u) => ({ body: { data: u.searchParams.get('customer_details[email]') === 'Pat@Example.com' ? [paidSession()] : [] } })]]);
    const r = await restoreAccess(cfg, { email: 'Pat@Example.com', code: 'abcd efgh jklm' }, f);
    expect(r.code).toBe('ABCD-EFGH-JKLM');
    await expect(restoreAccess(cfg, { email: 'Pat@Example.com', code: 'ZZZZ-ZZZZ-ZZZZ' }, f)).rejects.toMatchObject({ status: 404 });
    await expect(restoreAccess(cfg, { email: 'nope', code: 'ABCD-EFGH-JKLM' }, f)).rejects.toMatchObject({ status: 400 });
    const unpaidOnly = fakeFetch([['/v1/checkout/sessions', () => ({ body: { data: [paidSession({ payment_status: 'unpaid' })] } })]]);
    await expect(restoreAccess(cfg, { email: 'pat@example.com', code: 'ABCD-EFGH-JKLM' }, unpaidOnly)).rejects.toMatchObject({ status: 404 });
  });
});

describe('duplicate prevention, legacy prices and Mind Mastery', () => {
  it('requires an email and refuses a second LawAid purchase for the same email', async () => {
    await expect(createCheckout(cfg, { origin: 'https://app.test' })).rejects.toMatchObject({ status: 400, code: 'bad_email' });
    const owned = fakeFetch([['/v1/checkout/sessions', () => ({ body: { data: [paidSession()] } })]]);
    await expect(createCheckout(cfg, { origin: 'https://app.test', email: 'Pat@Example.com' }, owned)).rejects.toMatchObject({ status: 409, code: 'already_purchased' });
    expect(owned.calls.every((c) => (c.init.method || 'GET') === 'GET')).toBe(true);
  });

  it('still honours earlier $9.99 and $49.99 test purchases for restore, but not arbitrary amounts', () => {
    expect(isValidPurchase(cfg, paidSession({ amount_total: 999 }))).toBe(true);
    expect(isValidPurchase(cfg, paidSession({ amount_total: 4999 }))).toBe(true);
    expect(isValidPurchase(cfg, paidSession({ amount_total: 2500 }))).toBe(false);
  });

  const mmSession = (over = {}) =>
    paidSession({
      id: 'cs_test_mm1',
      amount_total: 19700,
      metadata: { app: 'lawaid', product: 'mind-mastery', access_code: 'MMMM-NNNN-PPPP', linked_session: 'cs_test_abc123' },
      ...over,
    });
  const mmOn = { ...cfg, mindMasteryEnroll: true };

  it('validates Mind Mastery at exactly $197 (no purchase credit)', () => {
    expect(isValidPurchase(cfg, mmSession(), PRODUCTS.MIND_MASTERY)).toBe(true);
    expect(isValidPurchase(cfg, mmSession({ amount_total: 14701 }), PRODUCTS.MIND_MASTERY)).toBe(false);
    expect(isValidPurchase(cfg, mmSession(), PRODUCTS.LAWAID)).toBe(false);
  });

  it('keeps the cross-product Mind Mastery checkout unavailable unless MIND_MASTERY_ENROLL=on', async () => {
    const token = signPass(cfg, { sessionId: 'cs_test_abc123', email: 'pat@example.com' });
    await expect(createCheckout(cfg, { origin: 'https://app.test', product: 'mind-mastery', token })).rejects.toMatchObject({ status: 503, code: 'mm_not_available' });
  });

  it('when enabled, creates a $197 checkout only for a verified, paid LawAid purchase, once', async () => {
    const token = signPass(cfg, { sessionId: 'cs_test_abc123', email: 'pat@example.com' });
    const f = fakeFetch([
      ['/v1/checkout/sessions/cs_test_abc123', () => ({ body: paidSession() })],
      ['/v1/payment_intents/search', () => ({ body: { data: [] } })],
      ['/v1/checkout/sessions', (_u, init) => ({ body: { id: 'cs_test_mm', url: 'https://checkout.stripe.com/c/pay/cs_test_mm', _b: init.body } })],
    ]);
    const r = await createCheckout(mmOn, { origin: 'https://app.test', product: 'mind-mastery', token }, f);
    expect(r.amount).toBe(19700);
    const sent = new URLSearchParams(f.calls.at(-1).init.body);
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('19700');
    expect(sent.get('metadata[linked_session]')).toBe('cs_test_abc123');
    const dup = fakeFetch([
      ['/v1/checkout/sessions/cs_test_abc123', () => ({ body: paidSession() })],
      ['/v1/payment_intents/search', () => ({ body: { data: [{ id: 'pi_1' }] } })],
    ]);
    await expect(createCheckout(mmOn, { origin: 'https://app.test', product: 'mind-mastery', token }, dup)).rejects.toMatchObject({ status: 409 });
    await expect(createCheckout(mmOn, { origin: 'https://app.test', product: 'mind-mastery', token: 'forged.x' })).rejects.toMatchObject({ status: 401 });
    const live = config({ STRIPE_SECRET_KEY: 'sk_live_x', ACCESS_TOKEN_SECRET: 'x'.repeat(48), STRIPE_MODE: 'live', MIND_MASTERY_ENROLL: 'on' });
    await expect(createCheckout(live, { origin: 'https://app.test', product: 'mind-mastery', token })).rejects.toMatchObject({ code: 'mm_not_live' });
  });

  it('verifies a Mind Mastery session into a mind-mastery pass, and restore returns both products', async () => {
    const f = fakeFetch([['/v1/checkout/sessions/cs_test_mm1', () => ({ body: mmSession() })]]);
    const r = await verifyCheckout(cfg, { sessionId: 'cs_test_mm1' }, f);
    expect(r.product).toBe('mind-mastery');
    expect(verifyPass(cfg, r.token)?.p).toBe('mind-mastery');
    const list = fakeFetch([['/v1/checkout/sessions', () => ({ body: { data: [paidSession(), mmSession()] } })]]);
    const rr = await restoreAccess(cfg, { email: 'pat@example.com', code: 'ABCD-EFGH-JKLM' }, list);
    expect(rr.products.map((p) => p.product)).toEqual(['mind-mastery']);
  });

  it('old passes without a product are LawAid passes', () => {
    const p = verifyPass(cfg, sign2(cfg, { sessionId: 'cs_test_1', email: 'a@b.co' }));
    expect(p.p).toBe('lawaid-ai');
  });
});

describe('report requests (leads)', async () => {
  const { sanitizeLead, submitLead } = await import('../api/_lib/lead.js');
  const body = { email: 'pat@example.com', consentReport: true, consentMarketing: false, report: { title: 'T', actions: ['a', 'b'] } };
  it('requires a valid email and explicit consent to email the report', () => {
    expect(() => sanitizeLead({ ...body, email: 'nope' })).toThrow(/valid email/);
    expect(() => sanitizeLead({ ...body, consentReport: false })).toThrow(/confirm/);
    expect(sanitizeLead(body).consent).toMatchObject({ report: true, marketing: false });
  });
  it('is unavailable until a webhook is configured, then forwards the request', async () => {
    await expect(submitLead({}, body)).rejects.toMatchObject({ status: 503 });
    let sent;
    const f = async (url, init) => ((sent = { url, init }), { ok: true });
    await submitLead({ LEAD_WEBHOOK_URL: 'https://hooks.example/x', LEAD_WEBHOOK_SECRET: 's' }, body, f);
    expect(sent.url).toBe('https://hooks.example/x');
    expect(JSON.parse(sent.init.body).consent.marketing).toBe(false);
    expect(sent.init.headers['X-LawAid-Secret']).toBe('s');
  });
});
