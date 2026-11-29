// Commercial journey: campaign Pressure Check → adaptive questions → instant insight →
// downloadable one-page report → emailed report with consent → $49 checkout (email first, duplicate
// prevention) → (after purchase) Mind Mastery shown at $197 with enrollment unavailable until qualified.
// Needs: server from scripts/serve.mjs with LEAD_WEBHOOK_URL=http://localhost:3099/hook (this script
// runs that capture server), and LAWAID_ACCESS_FILE (a pass signed by that server).
const { chromium, devices } = require('playwright');
const fs = require('fs');
const http = require('http');

const BASE = process.env.BASE_URL || 'http://localhost:3007';
const PASS = fs.readFileSync(process.env.LAWAID_ACCESS_FILE, 'utf8');
let step = 0;
const log = (m) => console.log(`  ${String(++step).padStart(2)}. ${m}`);
const assert = (c, m) => {
  if (!c) throw new Error(`Assertion failed: ${m}`);
};

const leads = [];
const hook = http
  .createServer((req, res) => {
    let b = '';
    req.on('data', (c) => (b += c));
    req.on('end', () => {
      leads.push(JSON.parse(b));
      res.end('ok');
    });
  })
  .listen(3099);

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [label, opts] of [
      ['desktop', { viewport: { width: 1280, height: 900 }, acceptDownloads: true }],
      ['phone', { ...(({ defaultBrowserType, ...o }) => o)(devices['iPhone 13']), acceptDownloads: true }],
    ]) {
      console.log(`\n▶ commercial journey (${label})`);
      step = 0;
      const ctx = await browser.newContext(opts);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
      p.on('console', (m) => m.type() === 'error' && !/fonts\.g|Failed to load resource/.test(m.text()) && errors.push(`${label} console: ${m.text()}`));

      // 1. Scroll-stopping campaign question
      await p.goto(`${BASE}/?campaign=holidays`);
      const card = p.getByTestId('pressure-check');
      await card.getByText(/The holidays don't stop when your life falls apart/).waitFor();
      assert(await p.getByText('$49', { exact: false }).first().isVisible(), '$49 price visible');
      const bodyText = await p.locator('body').innerText();
      assert(!/\$9\.99|\$49\.99|\$147\.01|credit/i.test(bodyText), 'no superseded prices or credits');
      assert(await p.getByText('Powered by TRUFiT Performance Wellness').first().isVisible(), 'powered-by line');
      log('Campaign link opens with the seasonal question; price $49 (no $9.99/$49.99/$147.01/credit); "Powered by TRUFiT Performance Wellness"');

      // 2–3. Concern + adaptive questions
      await card.getByRole('radio', { name: 'Dealing with my ex or the other side' }).click();
      await card.getByRole('heading', { name: 'When you hear from them, what usually happens?' }).waitFor();
      await card.getByRole('radio', { name: 'I react before I think' }).click();
      await card.getByRole('radio', { name: "I'm handling it myself" }).click();
      await card.getByRole('radio', { name: 'Barely holding on' }).click();
      log('Concern → 3 adaptive questions (follow-up question depends on the concern)');

      // 4. Immediate insight
      const report = p.getByTestId('report');
      await report.waitFor();
      const text = await report.innerText();
      assert(/Respond Under Pressure|Breathe Under Pressure/.test(text), 'principle in insight');
      assert(text.includes('I react before I think') && text.includes("I'm handling it myself"), 'uses actual answers');
      assert(text.includes('988'), 'support line for low steadiness');
      assert(/Your next three actions/i.test(text), 'actions section');
      assert(text.includes('not legal advice'), 'disclaimer on report');
      log('Instant personalized insight: actual answers, principle, 3 actions, support line, disclaimer');

      // 5. Downloadable report
      const [dl] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download report' }).click()]);
      const html = fs.readFileSync(await dl.path(), 'utf8');
      assert(dl.suggestedFilename().startsWith('TRUFiT-Performance-Wellness-Report-') && html.includes('The Cost of the Holidays') && html.includes('I react before I think'), 'downloaded report');
      log(`Report downloads as a standalone one-page file (${dl.suggestedFilename()})`);

      // 6. Email report with consent
      const before = leads.length;
      await p.getByRole('button', { name: 'Email my report' }).click();
      await p.getByText('Please enter a valid email address.').waitFor();
      await p.getByLabel('Email', { exact: true }).fill(`lead.${label}@example.com`);
      await p.getByRole('button', { name: 'Email my report' }).click();
      await p.getByText(/tick the box to confirm/).waitFor();
      await p.getByLabel('Email me this personalized report.').check();
      await p.getByRole('button', { name: 'Email my report' }).click();
      await p.getByText(/your report is on its way/).waitFor();
      assert(leads.length === before + 1, 'webhook received lead');
      const lead = leads.at(-1);
      assert(lead.email === `lead.${label}@example.com` && lead.consent.report === true && lead.consent.marketing === false, 'consent recorded, marketing opt-in off by default');
      assert(lead.report.answers.some((x) => x.a === 'I react before I think') && lead.campaign === 'The Cost of the Holidays', 'report content forwarded');
      log('Emailed report requires a valid email + explicit consent; marketing opt-in is separate and off by default');

      // 7. Buy: email first (duplicate prevention), then a real Stripe Sandbox checkout at $49
      await p.getByRole('button', { name: /Get LawAid AI — \$49/ }).first().click();
      const dlg = p.getByRole('dialog', { name: 'Get LawAid AI' });
      await dlg.getByRole('button', { name: /Continue to secure checkout — \$49/ }).click();
      await dlg.getByText('Please enter the email address for your receipt.').waitFor();
      await dlg.getByLabel('Email for your receipt').fill(`buyer.${label}.${Date.now()}@example.com`);
      await dlg.getByRole('button', { name: /Continue to secure checkout/ }).click();
      await p.waitForURL(/checkout\.stripe\.com/, { timeout: 30000 }).catch(() => undefined);
      const onStripe = p.url().includes('checkout.stripe.com') || (await p.evaluate(() => location.href)).includes('checkout.stripe.com');
      assert(onStripe, 'redirected to Stripe Checkout');
      await p.goto(BASE);
      const noEmail = await p.evaluate(async () => (await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).status);
      assert(noEmail === 400, 'checkout without email refused');
      log('Buy asks for the receipt email, then opens a real Stripe Sandbox checkout ($49); no-email checkout refused (400)');

      // 8. Post-purchase Mind Mastery offer
      await p.evaluate((v) => {
        const pass = JSON.parse(v);
        localStorage.setItem('lawaid.access.v1', JSON.stringify({ ...pass, amount: 4900 }));
      }, PASS);
      await p.goto(`${BASE}/?reload=1#/steady`);
      await p.getByLabel(/organizing tool, not legal advice/).check();
      await p.getByRole('button', { name: 'Get started' }).click();
      await p.getByLabel('Give your case a name').fill('Smith divorce');
      await p.getByRole('button', { name: 'Continue' }).click();
      await p.getByRole('button', { name: 'Go to my case' }).click();
      await p.evaluate(() => (window.location.hash = '#/steady'));
      await p.getByRole('button', { name: 'See the program' }).click();
      const offer = p.getByRole('dialog').getByTestId('mind-mastery-offer');
      const ot = await offer.innerText();
      const idx = (s) => ot.indexOf(s);
      assert(idx('30-Day Transformational Program') > -1 && idx('Program price') > idx('30 days of guided lessons'), 'benefits shown before price');
      assert(ot.includes('$197 one-time') && !/credit|147\.01|49\.99/i.test(ot), 'Mind Mastery $197, no credit');
      assert(!/remaining investment|value of|worth \$/i.test(ot), 'no inflated value language');
      assert((await offer.getByRole('button', { name: 'Add & Enroll' }).count()) === 0, 'cross-product purchase control unavailable');
      assert(await offer.getByTestId('mm-enroll-soon').isVisible(), 'enrollment opens soon');
      log('Mind Mastery: benefits first, $197 one-time, no credit; purchase control unavailable until qualified');

      const mmApi = await p.evaluate(async (t) => (await fetch('/api/checkout', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ product: 'mind-mastery', token: JSON.parse(t).token }) })).json(), PASS);
      assert(mmApi.code === 'mm_not_available', `server keeps Mind Mastery checkout unavailable (${mmApi.code})`);
      log('Server also refuses the Mind Mastery checkout (mm_not_available) — LawAid release independent of Mind Mastery');
      await offer.getByRole('button', { name: /Continue to LawAid AI/ }).click();

      // 9. Member report
      await p.getByRole('button', { name: 'My Performance Wellness Report' }).click();
      const mr = p.getByRole('dialog').getByTestId('report');
      await mr.getByText('Smith divorce').first().waitFor();
      const [dl2] = await Promise.all([p.waitForEvent('download'), p.getByRole('dialog').getByRole('button', { name: 'Download report' }).click()]);
      assert(fs.readFileSync(await dl2.path(), 'utf8').includes('Your Performance Wellness Report'), 'member report download');
      log('In-app personal report (same one-page format) built from the customer\'s own data; downloads');

      // 10. Cancelled enrollment notice
      await p.goto(`${BASE}/?enroll=cancelled`);
      await p.getByText(/Mind Mastery enrollment was cancelled — you were not charged/).waitFor();
      log('Cancelled Mind Mastery checkout returns with "you were not charged"');

      // 11. Offline: app shell served by the service worker
      await p.goto(BASE);
      await p.evaluate(() => navigator.serviceWorker.ready);
      await p.reload();
      await ctx.setOffline(true);
      await p.reload();
      await p.getByText(/where things stand with Smith divorce/).waitFor({ timeout: 15000 });
      await ctx.setOffline(false);
      log('Offline: the installed app still opens with the customer\'s local data');

      await ctx.close();
      console.log(`✓ ${label}: all ${step} checks passed`);
    }
    if (errors.length) throw new Error(errors.join('\n'));
  } catch (e) {
    console.error(`\n✗ ${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
    hook.close();
  }
})();
