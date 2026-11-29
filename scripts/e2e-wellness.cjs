// Post-purchase journey without a card payment: wellness tools, learning, persistence,
// restore refusal against real Stripe, forged-pass relock and API input checks.
// Needs LAWAID_ACCESS_FILE (a pass signed by the running server) and the server from scripts/serve.mjs.
const { chromium, devices } = require('playwright');
const fs = require('fs');
const BASE = process.env.BASE_URL || 'http://localhost:3007';
const PASS = fs.readFileSync(process.env.LAWAID_ACCESS_FILE, 'utf8');
let step = 0;
const log = (m) => console.log(`  ${String(++step).padStart(2)}. ${m}`);
const assert = (c, m) => { if (!c) throw new Error(`Assertion failed: ${m}`); };

(async () => {
  const browser = await chromium.launch();
  const errors = [];
  try {
    for (const [label, opts] of [['desktop', { viewport: { width: 1280, height: 900 } }], ['phone', (({ defaultBrowserType, ...o }) => o)(devices['iPhone 13'])]]) {
      console.log(`\n▶ wellness & access (${label})`);
      step = 0;
      const ctx = await browser.newContext(opts);
      const a = await ctx.newPage();
      a.on('pageerror', (e) => errors.push(`${label}: ${e.message}`));
      await a.goto(BASE);
      await a.getByRole('heading', { name: /Get through your legal case/ }).waitFor();
      log('Without a purchase the app is locked behind the sales page');
      await a.evaluate((v) => localStorage.setItem('lawaid.access.v1', v), PASS);
      await a.reload();
      await a.getByLabel(/organizing tool, not legal advice/).check();
      await a.getByRole('button', { name: 'Get started' }).click();
      await a.getByLabel('Give your case a name').fill('Smith divorce');
      await a.getByRole('button', { name: 'Continue' }).click();
      await a.getByRole('button', { name: 'Go to my case' }).click();
      await a.getByText(/where things stand with Smith divorce/).waitFor();
      log('Valid access pass unlocks the app; onboarding completes');

      await a.getByRole('radio', { name: 'Stressed' }).click();
      await a.getByLabel('One thing I can control today').fill('Call my lawyer about the hearing');
      await a.getByRole('button', { name: 'Save check-in' }).click();
      await a.getByText('Feeling stressed').waitFor();
      await a.getByText(/today is heavy/).waitFor();
      log('Daily check-in saved; high stress shows support guidance (988)');

      await a.evaluate(() => (window.location.hash = '#/steady'));
      await a.getByRole('heading', { name: 'Stay steady' }).waitFor();
      const names = ['Plan', 'Routine', 'Prepare', 'Focus', 'Rebuild', 'Think', 'Coach', 'Breathe', 'Reset', 'Athlete', 'Respond', 'Believe'];
      for (const n of names) assert(await a.getByRole('button', { name: new RegExp(`^\\d*\\s*${n} Under Pressure`) }).count(), `${n} Under Pressure listed`);
      await a.getByRole('button', { name: /Respond Under Pressure/ }).click();
      const d = a.getByRole('dialog');
      await d.getByText(/Would I be comfortable if a judge read this/).waitFor();
      await d.getByText(/National Domestic Violence Hotline/).waitFor();
      await d.getByLabel(/^Reflect:/).fill('I want to keep things calm for the kids.');
      await d.getByRole('button', { name: 'I practiced this today' }).click();
      await d.getByRole('button', { name: 'Close' }).first().click();
      await a.getByText('1 of 12 practiced').waitFor();
      log('All 12 Under Pressure principles listed; practice + reflection recorded, safety note shown');

      await a.getByRole('button', { name: /90-second reset/ }).click();
      await d.getByRole('button', { name: 'Start' }).click();
      await a.getByText(/Breathe in gently/).waitFor();
      await a.getByText(/Breathe out slowly/).waitFor({ timeout: 8000 });
      await d.getByRole('button', { name: 'Close' }).first().click();
      log('Breathing reset runs (in 4s → out 6s)');

      await a.getByRole('button', { name: /What can I control\?/ }).click();
      await a.getByLabel("What's on your mind?").fill('What the judge decides about the house');
      await d.getByRole('button', { name: 'Not mine to control' }).click();
      await a.getByLabel("What's on your mind?").fill('Gather bank statements');
      await d.getByRole('button', { name: 'I can control' }).click();
      await d.getByRole('button', { name: 'Close' }).first().click();
      await a.getByText('Gather bank statements').waitFor();
      log('Control sort saves items; "I can control" list shown');

      await a.getByRole('button', { name: /Prepare for a hard conversation/ }).click();
      await d.getByLabel('What is the conversation?').fill('Holiday schedule with my ex');
      await d.getByLabel('My next constructive action').fill('Propose two dates in writing');
      await d.getByRole('button', { name: 'Save' }).click();
      await a.getByText('Holiday schedule with my ex').waitFor();
      log('Hard-conversation plan saved');

      assert(await a.getByText('Mind Warriors Tribe').isVisible(), 'Tribe intro');
      assert(await a.getByText('TRUFiT Mind Mastery').first().isVisible(), 'Mind Mastery intro');
      assert((await a.getByRole('link', { name: /Watch the introduction/ }).getAttribute('href')).startsWith('https://vimeo.com/'), 'intro video link');
      assert(await a.getByText(/Call or text/).first().isVisible(), 'crisis resources');
      log('Mind Warriors Tribe + Mind Mastery introduced; crisis resources visible');

      await a.evaluate(() => (window.location.hash = '#/guide'));
      await a.getByText('Children and co-parenting').click();
      await a.getByRole('button', { name: /Add question: What parenting schedule is realistic/ }).click();
      await a.getByRole('button', { name: /Added: What parenting schedule/ }).waitFor();
      log('Divorce guide topic opens; lawyer question added in one tap');

      await a.reload();
      await a.evaluate(() => (window.location.hash = '#/steady'));
      await a.getByText('1 of 12 practiced').waitFor();
      await a.getByText('Holiday schedule with my ex').waitFor();
      await a.evaluate(() => (window.location.hash = '#/lawyer?tab=questions'));
      await a.getByText('What parenting schedule is realistic to ask for?').waitFor();
      await a.evaluate(() => (window.location.hash = '#/settings'));
      await a.getByText('Lifetime access — paid').waitFor();
      log('Reload: still unlocked; wellness, questions and purchase status persist');

      // Restore refusal against real Stripe (read-only lookup)
      const c2 = await browser.newContext(opts);
      const b = await c2.newPage();
      await b.goto(BASE);
      await b.getByRole('button', { name: 'Restore purchase' }).first().click();
      const rd = b.getByRole('dialog');
      await rd.getByRole('button', { name: 'Restore access' }).click();
      await rd.getByText(/Enter the email you used at checkout and your 12-character access code/).waitFor();
      await rd.getByLabel('Email used at checkout').fill('nobody@example.com');
      await rd.getByLabel('Access code').fill('ZZZZ-ZZZZ-ZZZZ');
      await rd.getByRole('button', { name: 'Restore access' }).click();
      await rd.getByText(/could not find a purchase with that email and access code/).waitFor({ timeout: 30000 });
      log('Restore validates input and refuses an unknown email/code (checked against Stripe)');

      await b.evaluate(() => localStorage.setItem('lawaid.access.v1', JSON.stringify({ token: 'eyJ2IjoxfQ.forged', code: 'AAAA-AAAA-AAAA', email: 'x@y.z', verifiedAt: new Date().toISOString() })));
      await b.reload();
      await b.getByRole('heading', { name: /Get through your legal case/ }).waitFor({ timeout: 15000 });
      log('Forged access pass is rejected by the server and the app re-locks');

      await b.goto(`${BASE}/?session_id=cs_test_doesnotexist123`);
      await b.getByText(/couldn't confirm your purchase yet/).waitFor({ timeout: 30000 });
      log('Unknown Stripe checkout session is not accepted');

      const codes = await b.evaluate(async () => {
        const post = (u, body) => fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.status);
        return [await post('/api/verify', { sessionId: '../customers' }), (await fetch('/api/checkout')).status, await post('/api/session', { token: 'x.y' })];
      });
      assert(codes[0] === 400 && codes[1] === 405 && codes[2] === 401, `API negatives ${codes}`);
      log('API rejects malformed session ids (400), GET (405) and bad passes (401)');
      await c2.close();
      await ctx.close();
      console.log(`✓ ${label}: all ${step} checks passed`);
    }
    if (errors.length) throw new Error(errors.join('\n'));
  } catch (e) {
    console.error(`\n✗ ${e.message}`);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
})();
