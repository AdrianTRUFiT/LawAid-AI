// Responsive audit: every page and every dialog on phone + tablet viewports.
// Checks: no horizontal overflow, touch targets >= 44px on touch devices,
// form fields >= 16px font (prevents iOS zoom-on-focus), dialogs fit the screen with
// their action buttons reachable, and primary navigation is visible.
// Usage: npx vite preview --port 3007 &  then  node scripts/responsive-audit.cjs
// Env: BASE_URL, SHOTS=dir (save screenshots), STRICT=0 to report without failing.

const { chromium, devices } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:3007';
// The app is behind the paywall. Provide a purchased access pass (JSON from localStorage
// 'lawaid.access.v1', e.g. written by e2e-purchase.cjs --out) via LAWAID_ACCESS_FILE.
const LAWAID_ACCESS = process.env.LAWAID_ACCESS_FILE ? require('fs').readFileSync(process.env.LAWAID_ACCESS_FILE, 'utf8') : null;
async function withAccess(ctx) {
  if (LAWAID_ACCESS) await ctx.addInitScript((v) => localStorage.setItem('lawaid.access.v1', v), LAWAID_ACCESS);
}
const SHOTS = process.env.SHOTS;
const STRICT = process.env.STRICT !== '0';

const VIEWPORTS = [
  { name: 'iphone-se', ...devices['iPhone SE'] },
  { name: 'iphone-13', ...devices['iPhone 13'] },
  { name: 'iphone-13-landscape', ...devices['iPhone 13 landscape'] },
  { name: 'pixel-7', ...devices['Pixel 7'] },
  { name: 'ipad-mini-portrait', ...devices['iPad Mini'] },
  { name: 'ipad-landscape', ...devices['iPad (gen 7) landscape'] },
  { name: 'ipad-pro-portrait', ...devices['iPad Pro 11'] },
];

const ROUTES = ['home', 'steady', 'privacy', 'dates', 'todos', 'lawyer', 'lawyer?tab=questions', 'lawyer?tab=log', 'lawyer?tab=prep', 'journal', 'documents', 'costs', 'contacts', 'guide', 'settings'];
const DIALOGS = ['Date or deadline', 'To-do', 'Log a call or meeting', 'Question to ask', 'Note about what happened', 'Document', 'Bill or payment', 'Person'];

const iso = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function seedData() {
  const c = 'case1';
  const at = new Date().toISOString();
  const b = { caseId: c, createdAt: at };
  return {
    version: 1,
    profile: { name: 'Alexandria Montgomery-Okonkwo', disclaimerAcceptedAt: at },
    activeCaseId: c,
    cases: [
      { id: c, name: 'Montgomery-Okonkwo v. Montgomery-Okonkwo — Dissolution & Custody', caseType: 'Family / divorce / custody', myRole: 'Petitioner', court: 'Superior Court of California, County of Los Angeles — Stanley Mosk Courthouse', caseNumber: '24STFL01234567', otherParty: 'Christopher Montgomery-Okonkwo', representation: 'lawyer', stage: 'discovery', goals: 'Joint legal custody', budget: 15000, createdAt: at },
      { id: 'case2', name: 'Landlord deposit dispute', caseType: 'Housing / landlord-tenant', myRole: '', court: '', caseNumber: '', otherParty: '', representation: 'self', stage: 'starting', goals: '', createdAt: at },
    ],
    contacts: [
      { ...b, id: 'k1', name: 'Bartholomew Fitzgerald-Ramírez III', role: 'my_lawyer', organization: 'Fitzgerald-Ramírez Family Law Partners LLP', phone: '+1 (213) 555-0198', email: 'bartholomew.fitzgerald-ramirez@familylawpartners.example.com', notes: 'Best reached by email. Billing rate $425/hr.' },
      { ...b, id: 'k2', name: 'Priya Natarajan', role: 'legal_staff', organization: 'Paralegal', phone: '(213) 555-0199', email: 'priya@familylawpartners.example.com', notes: '' },
      { ...b, id: 'k3', name: 'Dept. 2 Clerk', role: 'court', organization: 'Stanley Mosk Courthouse', phone: '(213) 555-0100', email: '', notes: '' },
    ],
    dates: [
      { ...b, id: 'd1', title: 'Request for Order hearing — temporary custody and child support guideline calculation', kind: 'hearing', date: iso(2), time: '08:30', location: 'Stanley Mosk Courthouse, 111 N Hill St, Department 2, Room 240', notes: 'Bring income and expense declaration, pay stubs, and school attendance records.' },
      { ...b, id: 'd2', title: 'Financial disclosure due', kind: 'deadline', date: iso(14), time: '', location: '', notes: '' },
      { ...b, id: 'd3', title: 'Mediation', kind: 'meeting', date: iso(-10), time: '13:00', location: 'Zoom', notes: '' },
    ],
    tasks: [
      { ...b, id: 't1', title: 'Gather twelve months of bank statements for all joint and individual accounts', owner: 'me', dueDate: iso(-1), notes: '', done: false },
      { ...b, id: 't2', title: 'Send draft parenting plan with holiday schedule', owner: 'lawyer', dueDate: iso(-3), notes: '', done: false },
      { ...b, id: 't3', title: 'Ask school for attendance letter', owner: 'other', dueDate: '', notes: '', done: false },
      { ...b, id: 't4', title: 'Sign retainer', owner: 'me', dueDate: '', notes: '', done: true, completedAt: at },
    ],
    communications: [
      { ...b, id: 'm1', date: iso(-25), method: 'video', contactId: 'k1', initiatedBy: 'me', summary: 'Long discussion about the parenting schedule, the 2-2-3 rotation, and whether to request a child custody evaluation. Bartholomew recommended waiting until after mediation.', minutes: 45 },
    ],
    questions: [
      { ...b, id: 'q1', text: 'If the other side does not turn over their financial disclosures by the deadline, what can we do, and how long would a motion to compel take?', answered: false, answer: '' },
      { ...b, id: 'q2', text: 'Do I need to bring my child to the hearing?', answered: true, answer: 'No.', answeredOn: iso(-2) },
    ],
    documents: [
      { ...b, id: 'f1', title: 'FL-300_Request_for_Order_filed_stamped_conformed_copy_final_v3', category: 'Court filing', date: iso(-30), notes: '', sharedWithLawyer: true },
      { ...b, id: 'f2', title: 'Text messages screenshot', category: 'Evidence', date: iso(-12), notes: '', sharedWithLawyer: false },
    ],
    costs: [
      { ...b, id: 'x1', date: iso(-20), description: 'Monthly invoice — professional services rendered (detailed statement #10234)', kind: 'charge', category: 'Lawyer fees', amount: 12850.75, questioned: true, notes: '' },
      { ...b, id: 'x2', date: iso(-18), description: 'Payment', kind: 'payment', category: 'Lawyer fees', amount: 5000, questioned: false, notes: '' },
      { ...b, id: 'x3', date: iso(-15), description: 'Filing fee', kind: 'charge', category: 'Court fees', amount: 435, questioned: false, notes: '' },
      { ...b, id: 'x4', date: iso(-14), description: 'Expert / consultant', kind: 'charge', category: 'Expert / consultant', amount: 2400, questioned: false, notes: '' },
    ],
    journal: [
      { ...b, id: 'j1', date: iso(-4), title: 'Exchange at school was 45 minutes late; child was upset and missed dinner', body: 'Waited at the front office with the vice principal present. No message was sent.', important: true },
    ],
    dismissedTips: [],
  };
}

async function audit(page, ctx, where) {
  return page.evaluate(
    ({ touch, where }) => {
      const issues = [];
      const vw = window.innerWidth;
      const over = document.documentElement.scrollWidth - vw;
      if (over > 1) issues.push(`${where}: page scrolls sideways by ${over}px`);
      const visible = (el) => {
        const r = el.getBoundingClientRect();
        const s = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none' && !el.closest('[hidden]');
      };
      const scope = document.querySelector('[role=dialog]') ?? document;
      // Elements that stick out past the right edge (clipped content).
      for (const el of scope.querySelectorAll('main *, [role=dialog] *, header *, nav *')) {
        if (!visible(el)) continue;
        const r = el.getBoundingClientRect();
        if (r.right > vw + 1 && getComputedStyle(el).position !== 'fixed') {
          issues.push(`${where}: element past right edge <${el.tagName.toLowerCase()} class="${String(el.className).slice(0, 60)}"> right=${Math.round(r.right)}`);
          break;
        }
      }
      // Text that spills out of its own control (e.g. a label wider than its button).
      for (const el of scope.querySelectorAll('button, a.inline-flex, [role=tab], [role=radio]')) {
        if (!visible(el)) continue;
        if (el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).overflow === 'visible') {
          issues.push(`${where}: text overflows its control "${(el.textContent || '').trim().slice(0, 30)}" (${el.scrollWidth}>${el.clientWidth})`);
          break;
        }
      }
      // Touch targets.
      if (touch) {
        const seen = new Set();
        for (const el of scope.querySelectorAll('button, a[href], input, select, textarea, [role=tab], [role=menuitem]')) {
          if (!visible(el) || el.type === 'hidden' || el.closest('.sr-only')) continue;
          // A small checkbox is fine when its <label> (or the row) gives a big tap area.
          let r = el.getBoundingClientRect();
          if (el.type === 'checkbox' || el.type === 'radio') {
            const lab = el.id && document.querySelector(`label[for="${el.id}"]`);
            const wrap = el.closest('label') || lab?.parentElement;
            if (wrap) r = wrap.getBoundingClientRect();
          }
          const inline = el.tagName === 'A' && getComputedStyle(el).display === 'inline';
          if (inline) continue; // links inside sentences
          if (r.height < 44 || r.width < 44) {
            const label = (el.getAttribute('aria-label') || el.textContent || el.placeholder || el.type || '').trim().slice(0, 40);
            const key = `${el.tagName}:${label}`;
            if (seen.has(key)) continue;
            seen.add(key);
            issues.push(`${where}: small tap target ${Math.round(r.width)}x${Math.round(r.height)} <${el.tagName.toLowerCase()}> "${label}"`);
          }
        }
      }
      // iOS zooms the page when focusing a field with font-size < 16px.
      for (const el of scope.querySelectorAll('input:not([type=checkbox]):not([type=file]), select, textarea')) {
        if (!visible(el)) continue;
        const fs = parseFloat(getComputedStyle(el).fontSize);
        if (fs < 16) {
          issues.push(`${where}: field font ${fs}px (<16px causes iOS zoom) "${el.getAttribute('aria-label') || el.id}"`);
          break;
        }
      }
      // Dialog fits and its buttons are reachable.
      const dlg = document.querySelector('[role=dialog]');
      if (dlg) {
        const r = dlg.getBoundingClientRect();
        if (r.top < -1 || r.bottom > window.innerHeight + 1) issues.push(`${where}: dialog taller than screen (${Math.round(r.top)}..${Math.round(r.bottom)} of ${window.innerHeight})`);
        const btns = [...dlg.querySelectorAll('button')].filter((b) => /^(Save|Create case|Cancel)$/.test(b.textContent.trim()));
        for (const b of btns) {
          const br = b.getBoundingClientRect();
          if (br.bottom > window.innerHeight + 1) issues.push(`${where}: dialog button "${b.textContent.trim()}" is off screen`);
        }
      }
      return issues;
    },
    { touch: !!ctx.hasTouch, where },
  );
}

(async () => {
  const browser = await chromium.launch();
  const all = [];
  for (const vp of VIEWPORTS) {
    const { name, defaultBrowserType, ...opts } = vp;
    {
      const pctx = await browser.newContext(opts);
      const pp = await pctx.newPage();
      await pp.goto(BASE);
      await pp.getByRole('heading', { name: /Get through your legal case/ }).waitFor();
      const pIssues = await audit(pp, opts, `${name} landing/paywall`);
      const pc = pp.getByTestId('pressure-check');
      pIssues.push(...(await audit(pp, opts, `${name} pressure check`)));
      await pc.getByRole('radio').first().click();
      for (let i = 0; i < 3; i++) await pc.getByRole('radio').first().click();
      await pp.getByTestId('report').waitFor();
      pIssues.push(...(await audit(pp, opts, `${name} insight + report`)));
      await pp.getByRole('button', { name: 'Restore purchase' }).first().click();
      pIssues.push(...(await audit(pp, opts, `${name} restore dialog`)));
      await pp.keyboard.press('Escape');
      // Full-page screenshots briefly reset touch emulation, so take them after measuring.
      if (SHOTS) await pp.screenshot({ path: path.join(SHOTS, `${name}-insight.png`), fullPage: true });
      if (SHOTS) await pp.screenshot({ path: path.join(SHOTS, `${name}-paywall.png`), fullPage: true });
      if (pIssues.length) console.log(pIssues.map((i) => '    ' + i).join('\n'));
      all.push(...pIssues);
      await pctx.close();
    }
    const ctx = await browser.newContext(opts);
    await withAccess(ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(BASE);
    // Onboarding (first thing a new user sees)
    const issues0 = [];
    issues0.push(...(await audit(page, opts, `${name} welcome`)));
    await page.getByLabel(/organizing tool, not legal advice/).check();
    await page.getByRole('button', { name: 'Get started' }).click();
    issues0.push(...(await audit(page, opts, `${name} welcome step 2`)));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-welcome-2.png`) });
    await page.getByLabel('Give your case a name').fill('A case');
    await page.getByRole('button', { name: 'Continue' }).click();
    issues0.push(...(await audit(page, opts, `${name} welcome step 3`)));
    await page.evaluate((d) => localStorage.setItem('lawaid.data.v1', JSON.stringify(d)), seedData());
    await page.reload();
    const issues = [...issues0];
    const isDesktopNav = await page.locator('aside').isVisible();
    const hasBottomNav = await page.locator('nav[aria-label=Main]').last().isVisible();
    if (!isDesktopNav && !hasBottomNav) issues.push(`${name}: no navigation visible`);

    for (const r of ROUTES) {
      await page.evaluate((h) => (window.location.hash = h), `#/${r}`);
      await page.waitForTimeout(120);
      issues.push(...(await audit(page, opts, `${name} #/${r}`)));
      if (SHOTS) {
        fs.mkdirSync(SHOTS, { recursive: true });
        await page.screenshot({ path: path.join(SHOTS, `${name}-${r.replace(/\W/g, '_')}.png`), fullPage: false });
      }
    }
    await page.evaluate(() => (window.location.hash = '#/home'));
    for (const d of DIALOGS) {
      await page.getByRole('banner').getByRole('button', { name: 'Add', exact: true }).click();
      await page.getByRole('menuitem', { name: d }).click();
      await page.getByRole('dialog').waitFor();
      issues.push(...(await audit(page, opts, `${name} dialog "${d}"`)));
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-dialog-${d.replace(/\W/g, '_')}.png`) });
      await page.keyboard.press('Escape');
    }
    // Mind Mastery offer + member report
    await page.evaluate(() => (window.location.hash = '#/steady'));
    await page.getByRole('button', { name: 'Enroll with my credit' }).click();
    await page.getByRole('dialog').getByTestId('mind-mastery-offer').waitFor();
    issues.push(...(await audit(page, opts, `${name} Mind Mastery offer`)));
    if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-mm-offer.png`) });
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'My Performance Wellness Report' }).click();
    await page.getByRole('dialog').getByTestId('report').waitFor();
    issues.push(...(await audit(page, opts, `${name} member report`)));
    await page.keyboard.press('Escape');
    await page.evaluate(() => (window.location.hash = '#/home'));
    // Search + more menu
    await page.getByRole('button', { name: /Search your case/ }).click();
    issues.push(...(await audit(page, opts, `${name} search`)));
    await page.keyboard.press('Escape');
    if (!isDesktopNav) {
      await page.getByRole('button', { name: 'More' }).click();
      const sheet = await page.evaluate(() => {
        const el = document.querySelector('.fixed.inset-0 > div');
        const r = el?.getBoundingClientRect();
        return r ? { top: r.top, h: window.innerHeight } : null;
      });
      if (sheet && sheet.top < 0) issues.push(`${name}: "More" menu taller than screen`);
      if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}-more.png`) });
    }
    if (errors.length) issues.push(...errors.map((e) => `${name}: page error ${e}`));
    console.log(`${issues.length ? '✗' : '✓'} ${name} (${opts.viewport.width}x${opts.viewport.height}, ${isDesktopNav ? 'sidebar' : 'bottom tabs'}) — ${issues.length} issue(s)`);
    issues.forEach((i) => console.log('    ' + i));
    all.push(...issues);
    await ctx.close();
  }
  await browser.close();
  console.log(`\n${all.length} issue(s) total`);
  if (all.length && STRICT) process.exit(1);
})();
