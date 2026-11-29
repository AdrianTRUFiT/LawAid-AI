// Pure state logic: reducer, selectors and data normalization.
// Kept free of React so it can be unit tested.

import {
  AppData,
  CheckIn,
  Case,
  CollectionKey,
  Contact,
  Cost,
  DATA_VERSION,
  EntityOf,
  emptyData,
} from './types';
import { daysBetween, formatDate, formatMoney, todayISO } from './utils';
import { COMM_METHOD_LABELS, stageLabel } from './labels';

export const COLLECTIONS: CollectionKey[] = [
  'contacts',
  'dates',
  'tasks',
  'communications',
  'questions',
  'documents',
  'costs',
  'journal',
];

export type Action =
  | { type: 'setProfile'; patch: Partial<AppData['profile']> }
  | { type: 'createCase'; case: Case }
  | { type: 'updateCase'; id: string; patch: Partial<Case> }
  | { type: 'deleteCase'; id: string }
  | { type: 'setActiveCase'; id: string }
  | { type: 'add'; key: CollectionKey; item: EntityOf<CollectionKey> }
  | { type: 'update'; key: CollectionKey; id: string; patch: Partial<EntityOf<CollectionKey>> }
  | { type: 'remove'; key: CollectionKey; id: string }
  | { type: 'dismissTip'; id: string }
  | { type: 'setWellness'; patch: Partial<AppData['wellness']> }
  | { type: 'replaceAll'; data: AppData }
  | { type: 'reset' };

export function reducer(state: AppData, action: Action): AppData {
  switch (action.type) {
    case 'setProfile':
      return { ...state, profile: { ...state.profile, ...action.patch } };
    case 'createCase':
      return { ...state, cases: [...state.cases, action.case], activeCaseId: action.case.id };
    case 'updateCase':
      return {
        ...state,
        cases: state.cases.map((c) => (c.id === action.id ? { ...c, ...action.patch, id: c.id } : c)),
      };
    case 'deleteCase': {
      const cases = state.cases.filter((c) => c.id !== action.id);
      const next: AppData = { ...state, cases };
      for (const k of COLLECTIONS) {
        (next as any)[k] = (state[k] as { caseId: string }[]).filter((x) => x.caseId !== action.id);
      }
      next.activeCaseId = state.activeCaseId === action.id ? cases[0]?.id ?? null : state.activeCaseId;
      return next;
    }
    case 'setActiveCase':
      return state.cases.some((c) => c.id === action.id) ? { ...state, activeCaseId: action.id } : state;
    case 'add':
      return { ...state, [action.key]: [...(state[action.key] as any[]), action.item] };
    case 'update':
      return {
        ...state,
        [action.key]: (state[action.key] as any[]).map((x) =>
          x.id === action.id ? { ...x, ...action.patch, id: x.id, caseId: x.caseId } : x,
        ),
      };
    case 'remove':
      return { ...state, [action.key]: (state[action.key] as any[]).filter((x) => x.id !== action.id) };
    case 'dismissTip':
      return state.dismissedTips.includes(action.id)
        ? state
        : { ...state, dismissedTips: [...state.dismissedTips, action.id] };
    case 'setWellness':
      return { ...state, wellness: { ...state.wellness, ...action.patch } };
    case 'replaceAll':
      return normalizeData(action.data);
    case 'reset':
      return emptyData();
    default:
      return state;
  }
}

/** Accept anything (stored or imported JSON) and return a well-formed AppData. */
export function normalizeData(raw: unknown): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Record<string, unknown>;
  const arr = (v: unknown) => (Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && typeof (x as any).id === 'string') : []);
  const out: AppData = {
    ...base,
    version: DATA_VERSION,
    profile: { ...base.profile, ...(typeof r.profile === 'object' && r.profile ? (r.profile as object) : {}) },
    cases: arr(r.cases) as Case[],
    dismissedTips: Array.isArray(r.dismissedTips) ? (r.dismissedTips as unknown[]).filter((x): x is string => typeof x === 'string') : [],
    activeCaseId: typeof r.activeCaseId === 'string' ? r.activeCaseId : null,
  };
  const caseIds = new Set(out.cases.map((c) => c.id));
  for (const k of COLLECTIONS) {
    (out as any)[k] = arr(r[k]).filter((x: any) => caseIds.has(x.caseId));
  }
  const w = (r.wellness && typeof r.wellness === 'object' ? r.wellness : {}) as Record<string, unknown>;
  out.wellness = {
    checkIns: arr(w.checkIns) as AppData['wellness']['checkIns'],
    practices: arr(w.practices) as AppData['wellness']['practices'],
    controlItems: arr(w.controlItems) as AppData['wellness']['controlItems'],
    conversations: arr(w.conversations) as AppData['wellness']['conversations'],
    reflections:
      w.reflections && typeof w.reflections === 'object'
        ? Object.fromEntries(Object.entries(w.reflections as Record<string, unknown>).filter(([, v]) => typeof v === 'string')) as Record<string, string>
        : {},
  };
  out.costs = out.costs.map((c) => ({ ...c, amount: Number(c.amount) || 0 }));
  if (!out.activeCaseId || !caseIds.has(out.activeCaseId)) out.activeCaseId = out.cases[0]?.id ?? null;
  return out;
}

// ---------------- Selectors ----------------

export function forCase<K extends CollectionKey>(data: AppData, key: K, caseId: string | null): AppData[K] {
  if (!caseId) return [] as unknown as AppData[K];
  return (data[key] as { caseId: string }[]).filter((x) => x.caseId === caseId) as AppData[K];
}

export function costTotals(costs: Cost[]) {
  let charged = 0;
  let paid = 0;
  let questioned = 0;
  for (const c of costs) {
    if (c.kind === 'charge') charged += c.amount;
    else paid += c.amount;
    if (c.questioned) questioned += 1;
  }
  return { charged, paid, balance: charged - paid, questioned };
}

export function myLawyer(contacts: Contact[]): Contact | undefined {
  return contacts.find((c) => c.role === 'my_lawyer');
}

export interface SetupStep {
  id: string;
  label: string;
  done: boolean;
  route: string;
  action?: string;
}

export function homeSummary(data: AppData, caseId: string, today: string = todayISO()) {
  const c = data.cases.find((x) => x.id === caseId);
  const dates = forCase(data, 'dates', caseId);
  const tasks = forCase(data, 'tasks', caseId);
  const comms = forCase(data, 'communications', caseId);
  const questions = forCase(data, 'questions', caseId);
  const contacts = forCase(data, 'contacts', caseId);
  const documents = forCase(data, 'documents', caseId);
  const costs = forCase(data, 'costs', caseId);
  const journal = forCase(data, 'journal', caseId);

  const upcoming = dates
    .filter((d) => d.date >= today)
    .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  const openTasks = tasks.filter((t) => !t.done);
  const byDue = (a: { dueDate: string }, b: { dueDate: string }) =>
    (a.dueDate || '9999').localeCompare(b.dueDate || '9999');
  const mine = openTasks.filter((t) => t.owner !== 'lawyer').sort(byDue);
  const overdueMine = mine.filter((t) => t.dueDate && t.dueDate < today);
  const waitingOnLawyer = openTasks
    .filter((t) => t.owner === 'lawyer')
    .sort(byDue)
    .map((t) => ({
      task: t,
      overdue: !!t.dueDate && t.dueDate < today,
      daysWaiting: Math.max(0, daysBetween(t.createdAt.slice(0, 10), today)),
    }));

  const lawyer = myLawyer(contacts);
  const lawyerComms = comms
    .filter((m) => !lawyer || !m.contactId || m.contactId === lawyer.id || contacts.find((x) => x.id === m.contactId)?.role === 'legal_staff')
    .sort((a, b) => b.date.localeCompare(a.date));
  const lastContact = lawyerComms[0];
  const daysSinceContact = lastContact ? daysBetween(lastContact.date, today) : null;

  const openQuestions = questions.filter((q) => !q.answered);

  const hasLawyer = c?.representation === 'lawyer';
  const steps: SetupStep[] = [
    hasLawyer
      ? { id: 'lawyer', label: "Add your lawyer's contact details", done: !!lawyer, route: 'lawyer', action: 'contact' }
      : { id: 'contacts', label: 'Add the people involved in your case', done: contacts.length > 0, route: 'contacts', action: 'contact' },
    { id: 'date', label: 'Add your next court date or deadline', done: dates.length > 0, route: 'dates', action: 'date' },
    { id: 'story', label: 'Write down what has happened so far', done: journal.length > 0, route: 'journal', action: 'journal' },
    { id: 'doc', label: 'Save an important document', done: documents.length > 0, route: 'documents', action: 'document' },
    { id: 'question', label: hasLawyer ? 'Write down a question for your lawyer' : 'Write down a question you need answered', done: questions.length > 0, route: 'lawyer', action: 'question' },
  ];

  return {
    case: c,
    upcoming,
    nextDate: upcoming[0],
    mine,
    overdueMine,
    waitingOnLawyer,
    openQuestions,
    lawyer,
    lastContact,
    daysSinceContact,
    costs: costTotals(costs),
    steps,
    setupComplete: steps.every((s) => s.done),
  };
}

// ---------------- Search ----------------

export interface SearchHit {
  id: string;
  kind: string;
  title: string;
  detail: string;
  route: string;
}

export function searchCase(data: AppData, caseId: string | null, query: string): SearchHit[] {
  const q = query.trim().toLowerCase();
  if (!q || !caseId) return [];
  const has = (...v: (string | undefined)[]) => v.some((s) => s && s.toLowerCase().includes(q));
  const hits: SearchHit[] = [];
  for (const d of forCase(data, 'dates', caseId))
    if (has(d.title, d.location, d.notes)) hits.push({ id: d.id, kind: 'Date', title: d.title, detail: formatDate(d.date), route: 'dates' });
  for (const t of forCase(data, 'tasks', caseId))
    if (has(t.title, t.notes)) hits.push({ id: t.id, kind: 'To-do', title: t.title, detail: t.done ? 'Done' : t.dueDate ? `Due ${formatDate(t.dueDate)}` : 'Open', route: 'todos' });
  for (const m of forCase(data, 'communications', caseId))
    if (has(m.summary)) hits.push({ id: m.id, kind: 'Contact log', title: m.summary.slice(0, 80), detail: `${COMM_METHOD_LABELS[m.method]} · ${formatDate(m.date)}`, route: 'lawyer' });
  for (const x of forCase(data, 'questions', caseId))
    if (has(x.text, x.answer)) hits.push({ id: x.id, kind: 'Question', title: x.text, detail: x.answered ? 'Answered' : 'Open', route: 'lawyer' });
  for (const d of forCase(data, 'documents', caseId))
    if (has(d.title, d.notes, d.fileName, d.category)) hits.push({ id: d.id, kind: 'Document', title: d.title, detail: d.category, route: 'documents' });
  for (const c of forCase(data, 'costs', caseId))
    if (has(c.description, c.notes, c.category)) hits.push({ id: c.id, kind: 'Cost', title: c.description, detail: formatMoney(c.amount), route: 'costs' });
  for (const j of forCase(data, 'journal', caseId))
    if (has(j.title, j.body)) hits.push({ id: j.id, kind: 'Note', title: j.title, detail: formatDate(j.date), route: 'journal' });
  for (const c of forCase(data, 'contacts', caseId))
    if (has(c.name, c.organization, c.email, c.phone, c.notes)) hits.push({ id: c.id, kind: 'Contact', title: c.name, detail: c.organization, route: 'contacts' });
  return hits.slice(0, 50);
}

// ---------------- Meeting prep & summaries ----------------

export function buildMeetingAgenda(
  data: AppData,
  caseId: string,
  opts: { questionIds: string[]; includeWaiting: boolean; includeDates: boolean; includeRecent: boolean; includeCosts?: boolean },
  today: string = todayISO(),
): string {
  const s = homeSummary(data, caseId, today);
  const c = s.case;
  const lines: string[] = [];
  lines.push(`Meeting agenda — ${c?.name ?? 'My case'}`);
  if (c?.caseNumber) lines.push(`Case number: ${c.caseNumber}`);
  lines.push(`Prepared ${formatDate(today, { weekday: true })}`);
  lines.push('');

  const qs = forCase(data, 'questions', caseId).filter((q) => opts.questionIds.includes(q.id));
  if (qs.length) {
    lines.push('My questions:');
    qs.forEach((q, i) => lines.push(`  ${i + 1}. ${q.text}`));
    lines.push('');
  }
  if (opts.includeWaiting && s.waitingOnLawyer.length) {
    lines.push('Status check on items you said you would handle:');
    s.waitingOnLawyer.forEach(({ task, overdue }) =>
      lines.push(`  - ${task.title}${task.dueDate ? ` (expected ${formatDate(task.dueDate)}${overdue ? ' — past due' : ''})` : ''}`),
    );
    lines.push('');
  }
  if (opts.includeDates && s.upcoming.length) {
    lines.push('Upcoming dates — what do I need to do to prepare?');
    s.upcoming.slice(0, 5).forEach((d) => lines.push(`  - ${formatDate(d.date, { weekday: true })}: ${d.title}`));
    lines.push('');
  }
  if (opts.includeRecent) {
    const since = s.lastContact?.date ?? '';
    const recent = forCase(data, 'journal', caseId)
      .filter((j) => j.date >= since)
      .sort((a, b) => a.date.localeCompare(b.date));
    if (recent.length) {
      lines.push(since ? 'What has happened since we last spoke:' : 'What has happened:');
      recent.forEach((j) => lines.push(`  - ${formatDate(j.date)}: ${j.title}`));
      lines.push('');
    }
  }
  if (opts.includeCosts) {
    const flagged = forCase(data, 'costs', caseId).filter((x) => x.questioned && x.kind === 'charge');
    if (flagged.length) {
      lines.push('Billing questions:');
      flagged.forEach((x) => lines.push(`  - ${formatDate(x.date)}: ${x.description} (${formatMoney(x.amount)})${x.notes ? ' — ' + x.notes : ''}`));
      lines.push('');
    }
  }
  lines.push('Next steps agreed (fill in during the meeting):');
  lines.push('  - ');
  return lines.join('\n');
}

export function buildCaseSummary(data: AppData, caseId: string, today: string = todayISO()): string {
  const s = homeSummary(data, caseId, today);
  const c = s.case;
  if (!c) return '';
  const contacts = forCase(data, 'contacts', caseId);
  const journal = forCase(data, 'journal', caseId).sort((a, b) => a.date.localeCompare(b.date));
  const docs = forCase(data, 'documents', caseId).sort((a, b) => a.date.localeCompare(b.date));
  const L: string[] = [];
  L.push(`CASE SUMMARY — ${c.name}`);
  L.push(`Prepared ${formatDate(today)} by ${data.profile.name || 'me'}`);
  L.push('');
  L.push(`Type: ${c.caseType || '—'}`);
  L.push(`My role: ${c.myRole || '—'}`);
  L.push(`Court: ${c.court || '—'}`);
  L.push(`Case number: ${c.caseNumber || '—'}`);
  L.push(`Other party: ${c.otherParty || '—'}`);
  L.push(`Current stage: ${stageLabel(c.stage)}`);
  if (c.goals) L.push(`What I want to achieve: ${c.goals}`);
  L.push('');
  if (contacts.length) {
    L.push('PEOPLE');
    contacts.forEach((p) => L.push(`  - ${p.name}${p.organization ? `, ${p.organization}` : ''} (${p.role.replace(/_/g, ' ')})${p.phone ? ` · ${p.phone}` : ''}${p.email ? ` · ${p.email}` : ''}`));
    L.push('');
  }
  if (s.upcoming.length) {
    L.push('UPCOMING DATES');
    s.upcoming.forEach((d) => L.push(`  - ${formatDate(d.date, { weekday: true })}${d.time ? ' ' + d.time : ''}: ${d.title}${d.location ? ` @ ${d.location}` : ''}`));
    L.push('');
  }
  if (journal.length) {
    L.push('WHAT HAS HAPPENED');
    journal.forEach((j) => {
      L.push(`  - ${formatDate(j.date)}: ${j.title}${j.important ? ' [important]' : ''}`);
      if (j.body) L.push(`      ${j.body.replace(/\n/g, '\n      ')}`);
    });
    L.push('');
  }
  if (docs.length) {
    L.push('DOCUMENTS I HAVE');
    docs.forEach((d) => L.push(`  - ${d.title} (${d.category}${d.date ? ', ' + formatDate(d.date) : ''})`));
    L.push('');
  }
  if (s.openQuestions.length) {
    L.push('OPEN QUESTIONS');
    s.openQuestions.forEach((q) => L.push(`  - ${q.text}`));
    L.push('');
  }
  const t = s.costs;
  if (t.charged || t.paid) {
    L.push('COSTS');
    L.push(`  Billed: ${formatMoney(t.charged)} · Paid: ${formatMoney(t.paid)} · Balance: ${formatMoney(t.balance)}`);
  }
  return L.join('\n');
}

// ---------------- Wellness selectors ----------------

export function wellnessSummary(w: AppData['wellness'], today: string = todayISO()) {
  const byDate = [...w.checkIns].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const todayCheckIn = byDate.find((c) => c.date === today);
  // streak of consecutive days with a check-in, ending today or yesterday
  const days = new Set(w.checkIns.map((c) => c.date));
  let streak = 0;
  let d = days.has(today) ? today : addDays(today, -1);
  while (days.has(d)) {
    streak++;
    d = addDays(d, -1);
  }
  const last14: { date: string; checkIn?: CheckIn }[] = [];
  for (let i = 13; i >= 0; i--) {
    const date = addDays(today, -i);
    last14.push({ date, checkIn: byDate.find((c) => c.date === date) });
  }
  const recent = byDate.filter((c) => c.date > addDays(today, -7));
  const avgStress = recent.length ? recent.reduce((s, c) => s + c.stress, 0) / recent.length : null;
  const practicedIds = new Set(w.practices.map((p) => p.principleId));
  return { todayCheckIn, latest: byDate[0], streak, last14, avgStress, practicedCount: practicedIds.size, practicedIds };
}

function addDays(iso: string, n: number) {
  const [y, m, dd] = iso.split('-').map(Number);
  const dt = new Date(y, m - 1, dd + n);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}
