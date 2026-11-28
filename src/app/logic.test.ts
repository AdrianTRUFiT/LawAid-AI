import { describe, expect, it } from 'vitest';
import { buildCaseSummary, buildMeetingAgenda, costTotals, homeSummary, normalizeData, reducer, searchCase } from './logic';
import { AppData, Case, emptyData } from './types';
import { addDaysISO, buildICS, daysBetween, isValidISODate, parseISODate, toCSV, todayISO } from './utils';

const TODAY = '2026-03-10';

function mkCase(id = 'c1', over: Partial<Case> = {}): Case {
  return {
    id,
    name: 'Custody — Smith',
    caseType: 'Family / divorce / custody',
    myRole: 'Petitioner',
    court: 'County Family Court',
    caseNumber: 'FC-123',
    otherParty: 'J. Smith',
    representation: 'lawyer',
    stage: 'filed',
    goals: '',
    createdAt: '2026-03-01T10:00:00.000Z',
    ...over,
  };
}

function seed(): AppData {
  let s = reducer(emptyData(), { type: 'createCase', case: mkCase() });
  const base = { caseId: 'c1', createdAt: '2026-03-01T10:00:00.000Z' };
  s = reducer(s, { type: 'add', key: 'contacts', item: { ...base, id: 'l1', name: 'Ana Ruiz', role: 'my_lawyer', organization: 'Ruiz Law', phone: '', email: 'ana@example.com', notes: '' } });
  s = reducer(s, { type: 'add', key: 'dates', item: { ...base, id: 'd1', title: 'Hearing', kind: 'hearing', date: '2026-03-12', time: '09:30', location: 'Room 4', notes: '' } });
  s = reducer(s, { type: 'add', key: 'dates', item: { ...base, id: 'd0', title: 'Old', kind: 'other', date: '2026-02-01', time: '', location: '', notes: '' } });
  s = reducer(s, { type: 'add', key: 'tasks', item: { ...base, id: 't1', title: 'Gather pay stubs', owner: 'me', dueDate: '2026-03-08', notes: '', done: false } });
  s = reducer(s, { type: 'add', key: 'tasks', item: { ...base, id: 't2', title: 'Send draft agreement', owner: 'lawyer', dueDate: '2026-03-09', notes: '', done: false } });
  s = reducer(s, { type: 'add', key: 'communications', item: { ...base, id: 'm1', date: '2026-02-15', method: 'call', contactId: 'l1', initiatedBy: 'me', summary: 'Discussed schedule' } });
  s = reducer(s, { type: 'add', key: 'questions', item: { ...base, id: 'q1', text: 'Will I need to testify?', answered: false, answer: '' } });
  s = reducer(s, { type: 'add', key: 'costs', item: { ...base, id: 'x1', date: '2026-03-01', description: 'Invoice', kind: 'charge', category: 'Lawyer fees', amount: 1200, questioned: true, notes: '' } });
  s = reducer(s, { type: 'add', key: 'costs', item: { ...base, id: 'x2', date: '2026-03-02', description: 'Payment', kind: 'payment', category: 'Lawyer fees', amount: 500, questioned: false, notes: '' } });
  s = reducer(s, { type: 'add', key: 'journal', item: { ...base, id: 'j1', date: '2026-03-03', title: 'Missed pickup', body: 'Waited 40 min', important: true } });
  return s;
}

describe('dates', () => {
  it('parses ISO dates as local dates', () => {
    const d = parseISODate('2026-01-05');
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2026, 0, 5]);
    expect(todayISO(d)).toBe('2026-01-05');
  });
  it('validates dates', () => {
    expect(isValidISODate('2026-02-29')).toBe(false);
    expect(isValidISODate('2028-02-29')).toBe(true);
    expect(isValidISODate('nope')).toBe(false);
  });
  it('computes day differences across DST', () => {
    expect(daysBetween('2026-03-01', '2026-03-15')).toBe(14);
    expect(addDaysISO('2026-12-31', 1)).toBe('2027-01-01');
  });
});

describe('reducer', () => {
  it('creates and activates a case', () => {
    const s = reducer(emptyData(), { type: 'createCase', case: mkCase() });
    expect(s.activeCaseId).toBe('c1');
  });
  it('updates without changing id or caseId', () => {
    const s = reducer(seed(), { type: 'update', key: 'tasks', id: 't1', patch: { done: true, id: 'zzz', caseId: 'other' } as any });
    const t = s.tasks.find((x) => x.id === 't1')!;
    expect(t.done).toBe(true);
    expect(t.caseId).toBe('c1');
  });
  it('deletes a case and all of its records', () => {
    let s = seed();
    s = reducer(s, { type: 'createCase', case: mkCase('c2', { name: 'Other' }) });
    s = reducer(s, { type: 'deleteCase', id: 'c1' });
    expect(s.cases.map((c) => c.id)).toEqual(['c2']);
    expect(s.tasks.length + s.dates.length + s.costs.length + s.journal.length + s.contacts.length).toBe(0);
    expect(s.activeCaseId).toBe('c2');
    s = reducer(s, { type: 'deleteCase', id: 'c2' });
    expect(s.activeCaseId).toBeNull();
  });
  it('removes and re-adds (undo)', () => {
    const s0 = seed();
    const item = s0.questions[0];
    const s1 = reducer(s0, { type: 'remove', key: 'questions', id: item.id });
    expect(s1.questions).toHaveLength(0);
    const s2 = reducer(s1, { type: 'add', key: 'questions', item });
    expect(s2.questions).toEqual([item]);
  });
});

describe('normalizeData', () => {
  it('handles garbage input', () => {
    expect(normalizeData(null).cases).toEqual([]);
    expect(normalizeData('x').cases).toEqual([]);
    expect(normalizeData({ cases: 'bad', tasks: [1, null] }).tasks).toEqual([]);
  });
  it('drops orphans and fixes the active case', () => {
    const s = seed();
    const n = normalizeData({ ...s, activeCaseId: 'missing', tasks: [...s.tasks, { id: 'o', caseId: 'gone' }] });
    expect(n.activeCaseId).toBe('c1');
    expect(n.tasks.some((t) => t.id === 'o')).toBe(false);
  });
  it('round-trips through JSON', () => {
    const s = seed();
    expect(normalizeData(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe('homeSummary', () => {
  const h = homeSummary(seed(), 'c1', TODAY);
  it('finds upcoming dates only', () => {
    expect(h.upcoming.map((d) => d.id)).toEqual(['d1']);
  });
  it('splits my tasks from lawyer promises and flags overdue', () => {
    expect(h.overdueMine.map((t) => t.id)).toEqual(['t1']);
    expect(h.waitingOnLawyer).toHaveLength(1);
    expect(h.waitingOnLawyer[0].overdue).toBe(true);
  });
  it('tracks last lawyer contact', () => {
    expect(h.daysSinceContact).toBe(23);
  });
  it('totals costs', () => {
    expect(h.costs).toEqual({ charged: 1200, paid: 500, balance: 700, questioned: 1 });
    expect(costTotals([])).toEqual({ charged: 0, paid: 0, balance: 0, questioned: 0 });
  });
  it('reports setup progress', () => {
    expect(h.steps.find((s) => s.id === 'lawyer')!.done).toBe(true);
    expect(h.steps.find((s) => s.id === 'doc')!.done).toBe(false);
    expect(h.setupComplete).toBe(false);
  });
});

describe('search, agenda and summary', () => {
  const s = seed();
  it('searches across record types', () => {
    expect(searchCase(s, 'c1', 'pickup').map((h) => h.id)).toEqual(['j1']);
    expect(searchCase(s, 'c1', 'ana').map((h) => h.kind)).toContain('Contact');
    expect(searchCase(s, 'c1', '  ')).toEqual([]);
  });
  it('builds a meeting agenda', () => {
    const a = buildMeetingAgenda(s, 'c1', { questionIds: ['q1'], includeWaiting: true, includeDates: true, includeRecent: true, includeCosts: true }, TODAY);
    expect(a).toContain('Will I need to testify?');
    expect(a).toContain('Send draft agreement');
    expect(a).toContain('past due');
    expect(a).toContain('Hearing');
    expect(a).toContain('Missed pickup');
    expect(a).toContain('Billing questions');
  });
  it('builds a case summary', () => {
    const t = buildCaseSummary(s, 'c1', TODAY);
    expect(t).toContain('FC-123');
    expect(t).toContain('Ana Ruiz');
    expect(t).toContain('Balance: $700.00');
  });
});

describe('exports', () => {
  it('creates valid ICS', () => {
    const ics = buildICS([{ id: 'a', title: 'Hearing, room 4', date: '2026-03-12', time: '09:30', location: '', notes: 'Bring ID' }], new Date('2026-03-01T00:00:00Z'));
    expect(ics).toContain('DTSTART:20260312T093000');
    expect(ics).toContain('DTEND:20260312T103000');
    expect(ics).toContain('SUMMARY:Hearing\\, room 4');
    const allDay = buildICS([{ id: 'b', title: 'Due', date: '2026-03-31', time: '', location: '', notes: '' }]);
    expect(allDay).toContain('DTEND;VALUE=DATE:20260401');
  });
  it('escapes CSV', () => {
    expect(toCSV([['a', 'b,c', 'd"e']])).toBe('a,"b,c","d""e"');
  });
});
