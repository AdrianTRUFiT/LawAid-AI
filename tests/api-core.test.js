import { describe, expect, it } from 'vitest';
import { checkPass, config, createCheckout, isValidPurchase, newAccessCode, normalizeCode, restoreAccess, signPass, verifyCheckout, verifyPass } from '../api/_lib/core.js';

const cfg = config({ STRIPE_SECRET_KEY: 'rk_test_dummy', ACCESS_TOKEN_SECRET: 'x'.repeat(48) });

function paidSession(over = {}) {
  return {
    id: 'cs_test_abc123',
    object: 'checkout.session',
    mode: 'payment',
    status: 'complete',
    payment_status: 'paid',
    amount_total: 999,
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
  it('accepts only paid $9.99 LawAid sessions in the right mode', () => {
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
  it('creates a $9.99 one-time session with an access code and redirect URLs', async () => {
    const f = fakeFetch([['/v1/checkout/sessions', (_u, init) => ({ body: { id: 'cs_test_new', url: 'https://checkout.stripe.com/c/pay/cs_test_new', _sent: init.body } })]]);
    const r = await createCheckout(cfg, { origin: 'https://app.test', email: 'pat@example.com' }, f);
    expect(r.url).toContain('checkout.stripe.com');
    const sent = new URLSearchParams(f.calls[0].init.body);
    expect(sent.get('mode')).toBe('payment');
    expect(sent.get('line_items[0][price_data][unit_amount]')).toBe('999');
    expect(sent.get('line_items[0][price_data][currency]')).toBe('usd');
    expect(sent.get('metadata[app]')).toBe('lawaid');
    expect(sent.get('metadata[access_code]')).toMatch(/^.{4}-.{4}-.{4}$/);
    expect(sent.get('invoice_creation[invoice_data][custom_fields][0][value]')).toBe(sent.get('metadata[access_code]'));
    expect(sent.get('success_url')).toBe('https://app.test/?session_id={CHECKOUT_SESSION_ID}');
    expect(sent.get('customer_email')).toBe('pat@example.com');
    expect(f.calls[0].init.headers.Authorization).toBe('Bearer rk_test_dummy');
  });
  it('prefers APP_URL over the request origin', async () => {
    const f = fakeFetch([['/v1/checkout/sessions', () => ({ body: { id: 'cs_test_x', url: 'u' } })]]);
    await createCheckout({ ...cfg, appUrl: 'https://lawaid.example' }, { origin: 'https://evil.test' }, f);
    expect(new URLSearchParams(f.calls[0].init.body).get('cancel_url')).toBe('https://lawaid.example/?checkout=cancelled');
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
