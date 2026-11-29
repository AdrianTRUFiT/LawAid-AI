// End-to-end customer journey through REAL Stripe Checkout (test mode).
//   landing -> Stripe Checkout (test card 4242) -> verified -> access code -> onboarding -> use app
//   -> reload persistence -> restore on a second device -> negative cases.
// Usage: STRIPE_SECRET_KEY=... ACCESS_TOKEN_SECRET=... node scripts/serve.mjs &   then
//        node scripts/e2e-purchase.cjs [--out access.json]
// Env: BASE_URL (default http://localhost:3007), HTTPS_PROXY (used for Stripe pages when set),
//      SHOTS=dir for screenshots. Writes the purchased access pass to --out for other test suites.

const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:3007';
const SHOTS = process.env.SHOTS;
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx > -1 ? process.argv[outIdx + 1] : null;
const EMAIL = `lawaid.e2e+${Date.now()}@example.com`;

let step = 0;
const log = (m) => console.log(`  ${String(++step).padStart(2)}. ${m}`);
const assert = (c, m) => {
  if (!c) throw new Error(`Assertion failed: ${m}`);
};
const shot = async (p, n) => SHOTS && (fs.mkdirSync(SHOTS, { recursive: true }), await p.screenshot({ path: path.join(SHOTS, `${n}.png`), fullPage: true }));

async function launch() {
  const opts = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {};
  return chromium.launch(opts);
}

// Stripe renders the payment form inside js.stripe.com iframes; find fields in any frame.
async function inAnyFrame(page, selector, timeout = 30000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    for (const f of page.frames()) {
      const loc = f.locator(selector).first();
      if ((await loc.count().catch(() => 0)) && (await loc.isVisible().catch(() => false))) return loc;
    }
    await page.waitForTimeout(300);
  }
  throw new Error(`Stripe field not found: ${selector}`);
}

async function startBuy(page, email) {
  await page.getByRole('button', { name: /Get LawAid AI/ }).first().click();
  const d = page.getByRole('dialog', { name: 'Get LawAid AI' });
  await d.getByLabel('Email for your receipt').fill(email);
  await d.getByRole('button', { name: /Continue to secure checkout/ }).click();
}

async function payWithTestCard(page, card = '4242424242424242') {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
  try {
    const em = await inAnyFrame(page, 'input[name=email], input[placeholder="you@example.com"]', 4000);
    if (await em.isEditable()) await em.fill(EMAIL);
  } catch {
    /* email already set by the app (customer_email) */
  }
  // Choose "Card" in the payment-method list (inside the Stripe frame).
  await page.waitForTimeout(800);
  for (const f of page.frames()) {
    const r = f.getByText('Card', { exact: true }).first();
    if ((await r.count().catch(() => 0)) && (await r.isVisible().catch(() => false))) {
      await r.click().catch(() => undefined);
      break;
    }
  }
  await (await inAnyFrame(page, 'input[name=number]')).fill(card);
  await (await inAnyFrame(page, 'input[name=expiry]')).fill('12 / 34');
  await (await inAnyFrame(page, 'input[name=cvc]')).fill('123');
  for (const [sel, val] of [
    ['input[name=name]', 'Test Customer'],
    ['input[name=postalCode]', '10001'],
  ]) {
    try {
      await (await inAnyFrame(page, sel, 1500)).fill(val);
    } catch {
      /* not shown for this layout */
    }
  }
  try {
    const optIn = await inAnyFrame(page, 'input[name=linkOptIn]', 1000);
    if (await optIn.isChecked()) await optIn.uncheck({ force: true });
  } catch {
    /* Link not offered */
  }
  await (await inAnyFrame(page, '[data-testid=payment-form-submit-button], [data-testid=hosted-payment-submit-button]')).click();
}

(async () => {
  const browser = await launch();
  const errors = [];
  try {
    // ---------- Device A: purchase ----------
    console.log('\n▶ purchase journey (desktop)');
    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 900 }, ignoreHTTPSErrors: true });
    const a = await ctxA.newPage();
    global.__page = a;
    a.on('pageerror', (e) => errors.push(`A pageerror: ${e.message}`));
    a.on('console', (m) => m.type() === 'error' && a.url().startsWith(BASE) && !/fonts\.g/.test(m.text()) && errors.push(`A console: ${m.text()}`));

    await a.goto(BASE);
    await a.getByRole('heading', { name: /Get through your legal case/ }).waitFor();
    assert(await a.getByText('$49', { exact: false }).first().isVisible(), 'price shown');
    await shot(a, 'p01-landing');
    log('Landing page shows the offer and $49 price; app is locked');

    // Cancelled checkout -> notice, no access
    await startBuy(a, EMAIL);
    await a.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 });
    await a.goto(`${BASE}/?checkout=cancelled`);
    await a.getByText(/Checkout was cancelled — you have not been charged/).waitFor();
    log('Cancelled checkout returns to the landing page with "not charged" notice');

    // Declined card: Stripe shows an error, nothing is unlocked
    await startBuy(a, EMAIL);
    await payWithTestCard(a, '4000000000000002');
    const declined = await inAnyFrame(a, 'text=/declined/i', 45000);
    assert(await declined.isVisible(), 'decline message shown');
    assert(a.url().includes('checkout.stripe.com'), 'stays on checkout after decline');
    await shot(a, 'p01b-declined');
    log('Declined test card (4000 0000 0000 0002) is refused by Stripe; no access granted');
    await a.goto(BASE);
    await a.getByRole('heading', { name: /Get through your legal case/ }).waitFor();

    // Real purchase
    await startBuy(a, EMAIL);
    await payWithTestCard(a);
    await a.waitForURL((u) => u.toString().startsWith(BASE), { timeout: 60000 });
    log('Paid with Stripe test card 4242 and was redirected back');

    await a.getByRole('heading', { name: /Thank you — you're in/ }).waitFor({ timeout: 30000 });
    const code = (await a.getByTestId('access-code').innerText()).trim();
    assert(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(code), `access code format (${code})`);
    assert(!a.url().includes('session_id'), 'session id removed from address bar');
    await shot(a, 'p02-success');
    log(`Purchase verified server-side; access code ${code} shown`);

    await a.getByRole('button', { name: /^Continue/ }).click();
    await a.getByLabel(/organizing tool, not legal advice/).check();
    await a.getByRole('button', { name: 'Get started' }).click();
    await a.getByLabel('Give your case a name').fill('Smith divorce');
    await a.getByRole('button', { name: 'Continue' }).click();
    await a.getByRole('button', { name: 'Go to my case' }).click();
    await a.getByText(/where things stand with Smith divorce/).waitFor();
    log('Immediate access: onboarding completed, Home shown');

    // Use the wellness features
    await a.getByRole('radio', { name: 'Stressed' }).click();
    await a.getByLabel('One thing I can control today').fill('Call my lawyer about the hearing');
    await a.getByRole('button', { name: 'Save check-in' }).click();
    await a.getByText('Feeling stressed').waitFor();
    await a.evaluate(() => (window.location.hash = '#/steady'));
    await a.getByRole('heading', { name: 'Stay steady' }).waitFor();
    assert((await a.getByRole('button', { name: /Under Pressure/ }).count()) >= 12, 'twelve principles listed');
    await a.getByRole('button', { name: /Respond Under Pressure/ }).click();
    await a.getByRole('dialog').getByText(/Would I be comfortable if a judge read this/).waitFor();
    await a.getByRole('dialog').getByLabel(/^Reflect:/).fill('I want to keep things calm for the kids.');
    await a.getByRole('button', { name: 'I practiced this today' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    assert(await a.getByText('1 of 12 practiced').isVisible(), 'practice counted');
    await a.getByRole('button', { name: /90-second reset/ }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Start' }).click();
    await a.getByText(/Breathe in gently/).waitFor();
    await a.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    await a.getByRole('button', { name: /What can I control\?/ }).click();
    await a.getByLabel("What's on your mind?").fill('What the judge decides about the house');
    await a.getByRole('dialog').getByRole('button', { name: 'Not mine to control' }).click();
    await a.getByLabel("What's on your mind?").fill('Gather bank statements');
    await a.getByRole('dialog').getByRole('button', { name: 'I can control' }).click();
    await a.getByRole('dialog').getByRole('button', { name: 'Close' }).first().click();
    assert(await a.getByText('Gather bank statements').isVisible(), 'control focus list');
    await shot(a, 'p03-steady');
    log('Wellness: check-in, principle practice + reflection, breathing reset, control sort');

    await a.evaluate(() => (window.location.hash = '#/guide'));
    await a.getByText('Children and co-parenting').click();
    await a.getByRole('button', { name: /Add question: What parenting schedule is realistic/ }).click();
    await a.getByRole('button', { name: /Added: What parenting schedule/ }).waitFor();
    log('Divorce guide: topic opened, suggested lawyer question added');

    // Persistence
    await a.reload();
    await a.evaluate(() => (window.location.hash = '#/steady'));
    await a.getByText('1 of 12 practiced').waitFor();
    await a.evaluate(() => (window.location.hash = '#/lawyer?tab=questions'));
    await a.getByText('What parenting schedule is realistic to ask for?').waitFor();
    await a.evaluate(() => (window.location.hash = '#/settings'));
    await a.getByText('Lifetime access — paid').waitFor();
    log('Reload: still unlocked; wellness, questions and purchase status persisted');

    const pass = await a.evaluate(() => localStorage.getItem('lawaid.access.v1'));
    if (OUT) fs.writeFileSync(OUT, pass);

    // ---------- Device B: restore ----------
    console.log('\n▶ restore on a second device (phone)');
    const { defaultBrowserType, ...phone } = devices['iPhone 13'];
    const ctxB = await browser.newContext({ ...phone, ignoreHTTPSErrors: true });
    const bp = await ctxB.newPage();
    bp.on('pageerror', (e) => errors.push(`B pageerror: ${e.message}`));
    await bp.goto(BASE);
    await bp.getByRole('button', { name: 'Restore purchase' }).first().click();
    const dlg = bp.getByRole('dialog');
    await dlg.getByLabel('Email used at checkout').fill(EMAIL);
    await dlg.getByLabel('Access code').fill('ZZZZ-ZZZZ-ZZZZ');
    await dlg.getByRole('button', { name: 'Restore access' }).click();
    await dlg.getByText(/could not find a purchase with that email and access code/).waitFor({ timeout: 30000 });
    log('Wrong access code is refused');
    await dlg.getByLabel('Email used at checkout').fill(EMAIL.toUpperCase());
    await dlg.getByLabel('Access code').fill(code.toLowerCase().replace(/-/g, ' '));
    await dlg.getByRole('button', { name: 'Restore access' }).click();
    await bp.getByRole('button', { name: 'Get started' }).waitFor({ timeout: 30000 });
    await shot(bp, 'p04-restored-phone');
    log('Correct email + code (any case/spacing) restores access on the phone');

    // ---------- Negative: forged pass, bogus session ----------
    console.log('\n▶ security checks');
    const ctxC = await browser.newContext({ ignoreHTTPSErrors: true });
    const c = await ctxC.newPage();
    await c.goto(BASE);
    await c.evaluate(() => localStorage.setItem('lawaid.access.v1', JSON.stringify({ token: 'eyJ2IjoxfQ.forged', code: 'AAAA-AAAA-AAAA', email: 'x@y.z', verifiedAt: new Date().toISOString() })));
    await c.reload();
    await c.getByRole('heading', { name: /Get through your legal case/ }).waitFor({ timeout: 15000 });
    log('Forged access pass is detected and the app re-locks');

    await c.goto(`${BASE}/?session_id=cs_test_doesnotexist123`);
    await c.getByText(/couldn't confirm your purchase yet/).waitFor({ timeout: 30000 });
    log('Unknown checkout session is not accepted');

    const r = await c.evaluate(async () => {
      const res = await fetch('/api/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sessionId: '../customers' }) });
      return res.status;
    });
    assert(r === 400, 'malformed session id rejected');
    const g = await c.evaluate(async () => (await fetch('/api/checkout')).status);
    assert(g === 405, 'GET not allowed');
    log('API rejects malformed input and non-POST requests');

    if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
    console.log(`\n✓ purchase journey: all ${step} checks passed (Stripe TEST mode, email ${EMAIL})`);
  } catch (e) {
    if (global.__page) await global.__page.screenshot({ path: require('os').tmpdir() + '/lawaid-purchase-failure.png' }).catch(() => undefined);
    console.error(`\n✗ ${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
