// End-to-end walk-through of every user flow in LawAidAI.
// Usage: npm run build && npx vite preview --port 3007 &  then  npm run test:e2e
// Env: BASE_URL (default http://localhost:3007), SHOTS=dir to save screenshots.

const { chromium, devices } = require('playwright');
const fs = require('fs');
const os = require('os');
const path = require('path');

const BASE = process.env.BASE_URL || 'http://localhost:3007';
// The app is behind the paywall. Provide a purchased access pass (JSON from localStorage
// 'lawaid.access.v1', e.g. written by e2e-purchase.cjs --out) via LAWAID_ACCESS_FILE.
const LAWAID_ACCESS = process.env.LAWAID_ACCESS_FILE ? require('fs').readFileSync(process.env.LAWAID_ACCESS_FILE, 'utf8') : null;
async function withAccess(ctx) {
  if (LAWAID_ACCESS) await ctx.addInitScript((v) => localStorage.setItem('lawaid.access.v1', v), LAWAID_ACCESS);
}
const SHOTS = process.env.SHOTS;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return iso(d);
};

let step = 0;
const log = (m) => console.log(`  ${String(++step).padStart(2)}. ${m}`);
function assert(cond, msg) {
  if (!cond) throw new Error(`Assertion failed: ${msg}`);
}

async function shot(page, name) {
  if (!SHOTS) return;
  fs.mkdirSync(SHOTS, { recursive: true });
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });
}

async function run(label, contextOpts) {
  console.log(`\n▶ ${label}`);
  step = 0;
  const browser = await chromium.launch();
  const context = await browser.newContext({ ...contextOpts, acceptDownloads: true });
  await withAccess(context);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text()) && errors.push(`console: ${m.text()}`));
  const mobile = (contextOpts.viewport?.width ?? 1280) < 1024; // bottom tabs instead of sidebar
  const dialog = page.getByRole('dialog');
  const save = () => dialog.getByRole('button', { name: /^(Save|Create case)$/ }).click();
  const toast = (re) => page.getByRole('status').filter({ hasText: re }).first().waitFor();
  const openAdd = async (item) => {
    await page.getByRole('banner').getByRole('button', { name: 'Add', exact: true }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };
  const go = async (hash) => {
    await page.evaluate((h) => (window.location.hash = h), hash);
    await page.waitForTimeout(50);
  };

  await page.goto(BASE);
  try {
    await flows();
  } catch (e) {
    const f = path.join(os.tmpdir(), `lawaid-e2e-failure-${label}.png`);
    await page.screenshot({ path: f, fullPage: true }).catch(() => undefined);
    console.error(`  (failure screenshot: ${f})`);
    await browser.close();
    throw e;
  }
  await browser.close();
  if (errors.length) throw new Error(`Browser errors:\n${errors.join('\n')}`);
  console.log(`✓ ${label}: all ${step} checks passed, no console errors`);

  async function flows() {

  // ---------- Onboarding ----------
  const start = page.getByRole('button', { name: 'Get started' });
  assert(await start.isDisabled(), 'Get started disabled until disclaimer accepted');
  await page.getByLabel('What should we call you?').fill('Jordan Lee');
  await page.getByLabel(/organizing tool, not legal advice/).check();
  await shot(page, `${label}-01-welcome`);
  await start.click();
  log('Welcome + disclaimer');

  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByText('Please name your case.').waitFor();
  await page.getByLabel('Give your case a name').fill('Custody — Lee v. Lee');
  await page.getByLabel('Type of case').selectOption('Family / divorce / custody');
  await page.getByLabel('Where is the case now?').selectOption('filed');
  await page.getByLabel('Case number').fill('FC-2026-0042');
  await page.getByRole('button', { name: 'Continue' }).click();
  log('Case details with validation');

  await page.getByLabel('Name', { exact: true }).fill('Ana Ruiz');
  await page.getByLabel('Firm').fill('Ruiz Family Law');
  await page.getByLabel('Email').fill('not-an-email');
  await page.getByLabel('What is it?').fill('Temporary orders hearing');
  await page.getByLabel('Date').fill(inDays(2));
  await page.getByRole('button', { name: 'Go to my case' }).click();
  await page.getByText('That email address does not look right.').waitFor();
  await page.getByLabel('Email').fill('ana@ruizlaw.example');
  await page.getByRole('button', { name: 'Go to my case' }).click();
  await page.getByRole('heading', { name: /Jordan/ }).waitFor();
  log('Lawyer + first date, lands on Home');

  assert(await page.getByText('Temporary orders hearing').first().isVisible(), 'upcoming hearing on home');
  assert(await page.getByText(/Temporary orders hearing is in 2 days/).isVisible(), 'attention banner for near hearing');
  assert(await page.getByText(/2 of 5 done/).isVisible(), 'setup progress 2/5');
  await shot(page, `${label}-02-home`);
  log('Home shows next date, attention banner, setup progress');

  // ---------- To-dos ----------
  await openAdd('To-do');
  await save();
  await dialog.getByText('Please describe the to-do.').waitFor();
  await dialog.getByLabel('What needs to be done?').fill('Gather last 3 months of pay stubs');
  await dialog.getByLabel('Due date').fill(inDays(-1));
  await save();
  await toast(/To-do added/);
  assert(await page.getByText(/of your to-dos is past due/).isVisible(), 'overdue banner');
  await page.getByRole('checkbox', { name: /Mark "Gather last 3 months/ }).click();
  await page.waitForTimeout(100);
  assert(!(await page.getByText(/of your to-dos is past due/).isVisible()), 'overdue banner gone after done');
  await go('#/todos');
  await page.getByRole('tab', { name: /Done/ }).click();
  assert(await page.getByText('Gather last 3 months of pay stubs').isVisible(), 'done list');
  log('Add to-do, validation, overdue banner, complete it');

  // ---------- Conversation log with promise ----------
  await openAdd('Log a call or meeting');
  await dialog.getByLabel('What was discussed?').fill('Talked about the parenting schedule. Ana will request temporary orders.');
  await dialog.getByLabel('Did they promise to do anything?').fill('Send draft parenting plan\nCall opposing counsel');
  await dialog.getByLabel('Length (minutes)').fill('25');
  await save();
  await toast(/Tracking 2 follow-ups/);
  await go('#/lawyer');
  assert(await page.getByText('Send draft parenting plan').isVisible(), 'promise tracked');
  assert(await page.getByText(/Last conversation:/).isVisible(), 'last conversation');
  await page.getByRole('button', { name: 'Received' }).first().click();
  await page.waitForTimeout(100);
  assert((await page.getByRole('button', { name: 'Received' }).count()) === 1, 'one promise left');
  log('Log a call, promises become follow-ups, mark received');

  // ---------- Questions + meeting prep ----------
  await page.getByRole('button', { name: 'Add question' }).first().click();
  await dialog.getByLabel('Your question').fill('Do I need to bring my child to the hearing?');
  await save();
  await page.getByRole('tab', { name: /Questions/ }).click();
  assert(await page.getByText('Do I need to bring my child to the hearing?').isVisible(), 'question listed');
  await page.getByRole('tab', { name: /Meeting prep/ }).click();
  assert((await page.getByRole('tab', { name: /Meeting prep/ }).getAttribute('aria-selected')) === 'true', 'prep tab selected');
  assert((await page.getByRole('tab', { name: /Overview/ }).getAttribute('aria-selected')) === 'false', 'overview not selected');
  await page.waitForTimeout(250);
  const agenda = await page.getByLabel('Agenda preview').innerText();
  assert(agenda.includes('Do I need to bring my child') && agenda.includes('Call opposing counsel') && agenda.includes('Temporary orders hearing'), 'agenda content');
  const mailto = await page.getByRole('link', { name: /Email to my lawyer/ }).getAttribute('href');
  assert(mailto.startsWith('mailto:ana@ruizlaw.example?subject='), 'mailto to lawyer');
  await shot(page, `${label}-03-prep`);
  await page.getByRole('tab', { name: /Questions/ }).click();
  await page.getByRole('button', { name: 'Add answer' }).click();
  await dialog.getByLabel('Answer', { exact: true }).fill('No — children should not attend.');
  await save();
  assert(await page.getByText('Answered (1)').isVisible(), 'answered section');
  log('Questions, meeting agenda (mailto), recording answers');

  // ---------- Documents with file ----------
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lawaid-'));
  const fpath = path.join(tmp, 'Temporary-Orders-Petition.pdf');
  fs.writeFileSync(fpath, '%PDF-1.4\n% test document\n');
  await go('#/documents');
  await page.getByRole('button', { name: 'Add a document' }).click();
  await dialog.getByLabel('Choose file').setInputFiles(fpath);
  assert((await dialog.getByRole('textbox', { name: 'Name', exact: true }).inputValue()) === 'Temporary-Orders-Petition', 'name prefilled from file');
  await dialog.getByLabel('Kind of document').selectOption('Court filing');
  await dialog.getByLabel('I have given this to my lawyer').check();
  await save();
  await toast(/Document saved/);
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download Temporary/ }).click()]);
  const dlPath = await dl.path();
  assert(fs.readFileSync(dlPath, 'utf8').includes('test document'), 'downloaded file content');
  await openAdd('Document');
  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Original marriage certificate (paper)');
  await save();
  await page.getByLabel('Kind of document').selectOption('Court filing');
  assert((await page.getByText('Original marriage certificate').count()) === 0, 'category filter');
  await page.getByLabel('Kind of document').selectOption('');
  log('Upload document, download it back, paper-only doc, filters');

  // ---------- Costs ----------
  await go('#/costs');
  await page.getByRole('button', { name: 'Add a bill' }).click();
  await dialog.getByLabel('Description').fill('February invoice');
  await dialog.getByLabel('Amount ($)').fill('abc');
  await save();
  await dialog.getByText('Enter an amount greater than zero.').waitFor();
  await dialog.getByLabel('Amount ($)').fill('$1,250.50');
  await dialog.getByLabel(/question about this charge/).check();
  await save();
  await page.getByRole('button', { name: 'Record payment' }).click();
  await dialog.getByLabel('Description').fill('Payment by card');
  await dialog.getByLabel('Amount ($)').fill('250.50');
  await save();
  assert(await page.getByText('$1,000.00').first().isVisible(), 'balance $1,000');
  const [csv] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Export spreadsheet' }).click()]);
  assert(fs.readFileSync(await csv.path(), 'utf8').includes('February invoice'), 'csv export');
  log('Bills/payments, amount validation, running balance, CSV export');

  // ---------- Journal, contacts, dates ----------
  await openAdd('Note about what happened');
  await dialog.getByLabel('Headline').fill('Missed school pickup');
  await dialog.getByLabel('What happened').fill('Other parent did not arrive. Waited 40 minutes with teacher present.');
  await dialog.getByLabel('Mark as important').check();
  await save();
  await go('#/journal');
  assert(await page.getByText('Missed school pickup').isVisible(), 'journal entry');
  await openAdd('Person');
  await dialog.getByRole('textbox', { name: 'Name', exact: true }).fill('Clerk of Family Court');
  await dialog.getByLabel('Role').selectOption('court');
  await dialog.getByLabel('Phone').fill('(555) 010-2000');
  await save();
  await go('#/contacts');
  assert(await page.getByText('Clerk of Family Court').isVisible(), 'contact listed');
  assert(await page.getByRole('link', { name: '(555) 010-2000' }).isVisible(), 'tel link');
  await go('#/dates');
  await page.getByRole('button', { name: 'Add date' }).click();
  await dialog.getByLabel('What is it?').fill('Financial disclosure due');
  await dialog.getByLabel('Type').selectOption('deadline');
  await dialog.getByLabel('Date').fill(inDays(20));
  await save();
  const [ics] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Add all to my calendar' }).click()]);
  const icsText = fs.readFileSync(await ics.path(), 'utf8');
  assert(icsText.includes('BEGIN:VCALENDAR') && icsText.includes('Financial disclosure due'), 'ics export');
  log('Journal, people, dates + calendar export');

  // ---------- Edit, delete + undo ----------
  await page.getByRole('button', { name: /^Financial disclosure due/ }).click();
  await dialog.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).last().click();
  await toast(/Date deleted/);
  assert((await page.getByText('Financial disclosure due').count()) === 0, 'deleted');
  await page.getByRole('button', { name: 'Undo' }).click();
  await page.getByText('Financial disclosure due').waitFor();
  log('Delete with confirmation, then undo');

  // ---------- Search ----------
  if (mobile) await page.getByRole('button', { name: /Search your case/ }).click();
  else await page.keyboard.press('Control+k');
  await page.getByRole('searchbox', { name: 'Search' }).fill('pickup');
  await page.getByRole('dialog').getByRole('button', { name: /Missed school pickup/ }).click();
  await page.waitForURL(/#\/journal\?focus=/);
  log('Global search jumps to result');

  // ---------- Guide ----------
  await go('#/guide');
  await page.getByRole('tab', { name: 'Legal terms' }).click();
  await page.getByPlaceholder(/Look up a word/).fill('subpoena');
  assert(await page.getByText(/court order requiring someone to appear/).isVisible(), 'glossary search');
  await page.getByRole('tab', { name: 'Working with a lawyer' }).click();
  await page.getByRole('main').getByRole('button', { name: 'Add', exact: true }).first().click();
  await toast(/Added to your questions/);
  assert(await page.getByRole('button', { name: 'Added' }).first().isDisabled(), 'added state');
  log('Glossary search and adding suggested questions');

  // ---------- Persistence ----------
  await page.reload();
  await go('#/home');
  await page.getByRole('heading', { name: /Jordan/ }).waitFor();
  await go('#/documents');
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download Temporary/ }).click()]);
  assert(fs.readFileSync(await dl2.path(), 'utf8').includes('test document'), 'file persisted after reload');
  log('Everything persists after reload (including files)');

  // ---------- Mobile nav ----------
  if (mobile) {
    await page.getByRole('button', { name: 'More' }).click();
    await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Costs' }).click();
    await page.getByRole('heading', { name: 'Costs' }).waitFor();
    log('Mobile "More" menu navigation');
  }

  // ---------- Multiple cases ----------
  if (mobile) await page.getByRole('button', { name: 'More' }).click();
  await page.getByRole('button', { name: /^Case/ }).first().click();
  await page.getByRole('button', { name: 'Start another case' }).click();
  await dialog.getByLabel('Give your case a name').fill('Car accident claim');
  await dialog.getByLabel('Representation').selectOption('self');
  await save();
  await go('#/home');
  await page.getByText(/where things stand with Car accident claim/).waitFor();
  assert(await page.getByText('No upcoming dates.').isVisible(), 'new case is empty');
  await go('#/lawyer');
  await page.getByRole('heading', { name: 'Questions & advice' }).waitFor();
  log('Create second case (self-represented) — isolated data, adapted wording');

  // ---------- Settings: summary, backup, erase, restore ----------
  await go('#/settings');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await page.getByRole('button', { name: 'Summary' }).first().click();
  assert((await dialog.innerText()).includes('FC-2026-0042'), 'case summary');
  await dialog.getByRole('button', { name: 'Close' }).click();
  const [bk] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download backup' }).click()]);
  const backupPath = path.join(tmp, bk.suggestedFilename());
  await bk.saveAs(backupPath);
  assert(bk.suggestedFilename().endsWith('.zip'), 'zip backup');
  await page.getByRole('button', { name: 'Erase all data' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Erase everything' }).click();
  await page.getByRole('button', { name: 'Get started' }).waitFor();
  log('Case summary, backup download, erase all → back to welcome');

  // restore requires a case to reach settings: onboard minimal, then restore
  await page.getByLabel(/organizing tool, not legal advice/).check();
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByLabel('Give your case a name').fill('Temp');
  await page.getByRole('button', { name: 'Continue' }).click();
  await page.getByRole('button', { name: 'Go to my case' }).click();
  await go('#/settings');
  await page.getByLabel('Backup file').setInputFiles(backupPath);
  await page.getByRole('dialog').getByRole('button', { name: 'Replace and restore' }).click();
  await toast(/Backup restored with 1 file/);
  await page.getByRole('heading', { name: /Jordan/ }).waitFor();
  await go('#/documents');
  const [dl3] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /^Download Temporary/ }).click()]);
  assert(fs.readFileSync(await dl3.path(), 'utf8').includes('test document'), 'file restored from backup');
  await go('#/settings');
  assert((await page.getByText('Car accident claim').count()) === 1 && (await page.getByText('Temp', { exact: true }).count()) === 0, 'restore replaced data');
  await shot(page, `${label}-04-settings`);
  log('Restore from backup brings back cases and files');

  // ---------- Layout: no horizontal overflow on any page ----------
  for (const r of ['home', 'dates', 'todos', 'lawyer', 'journal', 'documents', 'costs', 'contacts', 'guide', 'settings']) {
    await go(`#/${r}`);
    await page.waitForTimeout(80);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert(over <= 1, `page ${r} overflows horizontally by ${over}px`);
  }
  log('No page overflows horizontally');

  // ---------- Keyboard: Escape closes dialogs ----------
  await openAdd('Question to ask');
  await page.keyboard.press('Escape');
  assert((await page.getByRole('dialog').count()) === 0, 'escape closes');
  log('Escape closes dialogs');

  await go('#/home');
  await shot(page, `${label}-05-home-full`);
  }
}

(async () => {
  try {
    await run('desktop', { viewport: { width: 1280, height: 900 } });
    const dev = (n) => {
      const { defaultBrowserType, ...o } = devices[n];
      return o;
    };
    await run('mobile', dev('iPhone 13'));
    await run('small-phone', dev('iPhone SE'));
    await run('tablet', dev('iPad Mini'));
  } catch (e) {
    console.error(`\n✗ ${e.message}`);
    process.exit(1);
  }
})();
