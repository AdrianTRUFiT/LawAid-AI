import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  Check,
  CircleDollarSign,
  CircleHelp,
  Clock,
  ListChecks,
  MapPin,
  NotebookPen,
  PhoneCall,
  X,
  Wind,
} from 'lucide-react';
import { useStore } from '../store';
import { homeSummary, wellnessSummary } from '../logic';
import { CheckInCard } from './Steady';
import { cancelledEnrollment } from '../access';
import { principleForToday } from '../wellness/principles';
import { useEditor } from '../forms';
import { navigate } from '../router';
import { Badge, Button, Card, IconButton, SectionTitle, TapCheckbox } from '../ui';
import { DATE_KIND_LABELS, OWNER_LABELS, STAGES, stageLabel } from '../labels';
import { addDaysISO, formatDate, formatMoney, formatTime, relativeDay, todayISO } from '../utils';

function greeting(name: string) {
  const h = new Date().getHours();
  const part = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  return name ? `${part}, ${name.split(' ')[0]}` : part;
}

export default function Home() {
  const { data, activeCase, update, dispatch } = useStore();
  const edit = useEditor();
  const [enrollCancelled] = React.useState(() => {
    const c = cancelledEnrollment();
    if (c) window.history.replaceState(null, '', `${window.location.pathname}#/home`);
    return c;
  });
  if (!activeCase) return null;
  const today = todayISO();
  const s = homeSummary(data, activeCase.id, today);
  const hasLawyer = activeCase.representation === 'lawyer';
  const stageIdx = STAGES.findIndex((x) => x.id === activeCase.stage);
  const showSetup = !s.setupComplete && !data.dismissedTips.includes(`setup:${activeCase.id}`);
  const stepsDone = s.steps.filter((x) => x.done).length;
  const ws = wellnessSummary(data.wellness, today);
  const todayPrinciple = principleForToday(today, ws.todayCheckIn?.stress);

  const attention: { tone: 'warn' | 'danger'; text: string; action: () => void; label: string }[] = [];
  if (s.overdueMine.length)
    attention.push({ tone: 'danger', text: `${s.overdueMine.length} of your to-dos ${s.overdueMine.length === 1 ? 'is' : 'are'} past due`, action: () => navigate('todos'), label: 'Review' });
  const overdueLawyer = s.waitingOnLawyer.filter((w) => w.overdue);
  if (hasLawyer && overdueLawyer.length)
    attention.push({
      tone: 'warn',
      text: `Your lawyer is past the expected date on ${overdueLawyer.length} item${overdueLawyer.length > 1 ? 's' : ''}`,
      action: () => navigate('lawyer'),
      label: 'Follow up',
    });
  if (hasLawyer && s.daysSinceContact !== null && s.daysSinceContact >= 21)
    attention.push({ tone: 'warn', text: `It's been ${s.daysSinceContact} days since you last spoke with your lawyer`, action: () => navigate('lawyer'), label: 'Check in' });
  if (s.nextDate && s.nextDate.date <= addDaysISO(today, 3))
    attention.push({ tone: 'warn', text: `${s.nextDate.title} is ${relativeDay(s.nextDate.date, today).toLowerCase()}`, action: () => navigate('dates', { focus: s.nextDate!.id }), label: 'Prepare' });
  if (activeCase.budget && s.costs.charged > activeCase.budget)
    attention.push({ tone: 'warn', text: `Costs are ${formatMoney(s.costs.charged - activeCase.budget)} over your budget`, action: () => navigate('costs'), label: 'View costs' });

  return (
    <div className="space-y-8">
      {enrollCancelled && (
        <div role="status" className="rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
          Mind Mastery enrollment was cancelled — you were not charged. You can enroll later from Stay steady.
        </div>
      )}
      <div>
        <p className="text-sm text-muted">{formatDate(today, { weekday: true })}</p>
        <h1 className="mt-1 font-serif text-3xl font-semibold tracking-tight">{greeting(data.profile.name)}</h1>
        <p className="mt-1 text-muted">Here's where things stand with {activeCase.name}.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <CheckInCard compact />
        <Card className="flex flex-col p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Principle for today</p>
          <p className="mt-1 font-serif text-xl font-semibold">{todayPrinciple.name}</p>
          <p className="mt-1 flex-1 text-sm text-muted">{todayPrinciple.angle}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="sm" variant="primary" onClick={() => navigate('steady', { principle: todayPrinciple.id })}>
              Try the 2-minute practice
            </Button>
            <Button size="sm" icon={Wind} onClick={() => navigate('steady', { tool: 'breathe' })}>
              90-second reset
            </Button>
          </div>
        </Card>
      </div>

      {/* Stage tracker */}
      <Card className="p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Where your case is</p>
            <p className="mt-1 font-serif text-xl font-semibold">{stageLabel(activeCase.stage)}</p>
          </div>
          <Button size="sm" variant="ghost" onClick={() => edit({ kind: 'case', item: activeCase })}>
            Update
          </Button>
        </div>
        <p className="mt-1 text-sm text-muted">{STAGES[stageIdx]?.help}</p>
        <div className="mt-4 flex gap-1" aria-hidden>
          {STAGES.map((st, i) => (
            <div key={st.id} title={st.label} className={`h-1.5 flex-1 rounded-full ${i <= stageIdx ? 'bg-accent' : 'bg-line'}`} />
          ))}
        </div>
        <a href="#/guide" className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-accent hover:underline">
          What happens at each stage <ArrowRight size={14} aria-hidden />
        </a>
      </Card>

      {attention.length > 0 && (
        <section aria-labelledby="attention">
          <SectionTitle>
            <span id="attention">Needs your attention</span>
          </SectionTitle>
          <div className="space-y-2">
            {attention.map((a) => (
              <div
                key={a.text}
                className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 ${a.tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-warn-soft text-warn'}`}
              >
                <span className="flex items-center gap-2 text-sm font-medium">
                  <AlertTriangle size={17} className="shrink-0" aria-hidden />
                  {a.text}
                </span>
                <button onClick={a.action} className="shrink-0 text-sm font-semibold underline underline-offset-2">
                  {a.label}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {showSetup && (
        <Card className="p-5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold">Set up your case</h2>
              <p className="text-sm text-muted">
                {stepsDone} of {s.steps.length} done — each step makes the rest of the app more useful.
              </p>
            </div>
            <IconButton label="Hide setup steps" icon={X} onClick={() => dispatch({ type: 'dismissTip', id: `setup:${activeCase.id}` })} />
          </div>
          <ul className="mt-4 divide-y divide-line">
            {s.steps.map((st) => (
              <li key={st.id} className="flex items-center justify-between gap-3 py-2.5">
                <span className="flex items-center gap-3 text-sm">
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border ${st.done ? 'border-accent bg-accent text-white' : 'border-line'}`}
                  >
                    {st.done && <Check size={14} aria-label="Done" />}
                  </span>
                  <span className={st.done ? 'text-muted line-through' : ''}>{st.label}</span>
                </span>
                {!st.done && (
                  <Button size="sm" aria-label={st.label} onClick={() => edit({ kind: st.action as any, preset: st.action === 'contact' ? { role: hasLawyer ? 'my_lawyer' : 'other' } : undefined })}>
                    Add
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
        {/* Next up */}
        <section>
          <SectionTitle right={<a href="#/dates" className="tap text-sm font-medium text-accent hover:underline">All dates</a>}>Coming up</SectionTitle>
          {s.upcoming.length === 0 ? (
            <Card className="p-5 text-sm text-muted">
              No upcoming dates.{' '}
              <button className="inline-link font-medium text-accent underline" onClick={() => edit({ kind: 'date' })}>
                Add a hearing or deadline
              </button>
            </Card>
          ) : (
            <Card className="divide-y divide-line">
              {s.upcoming.slice(0, 4).map((d) => (
                <a key={d.id} href={`#/dates?focus=${d.id}`} className="flex items-center gap-4 p-4 hover:bg-paper/60">
                  <div className="w-14 shrink-0 rounded-lg bg-paper py-1.5 text-center">
                    <div className="text-[11px] font-semibold uppercase text-muted">{new Date(d.date + 'T00:00').toLocaleDateString(undefined, { month: 'short' })}</div>
                    <div className="font-serif text-xl font-semibold leading-none">{Number(d.date.slice(8))}</div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="flex flex-wrap items-center gap-x-3 text-sm text-muted">
                      <span>{DATE_KIND_LABELS[d.kind]}</span>
                      {d.time && (
                        <span className="inline-flex items-center gap-1">
                          <Clock size={13} aria-hidden /> {formatTime(d.time)}
                        </span>
                      )}
                      {d.location && (
                        <span className="inline-flex min-w-0 items-center gap-1 truncate">
                          <MapPin size={13} aria-hidden /> {d.location}
                        </span>
                      )}
                    </p>
                  </div>
                  <Badge tone={d.date <= addDaysISO(today, 7) ? 'warn' : 'neutral'}>{relativeDay(d.date, today)}</Badge>
                </a>
              ))}
            </Card>
          )}
        </section>

        {/* My to-dos */}
        <section>
          <SectionTitle right={<a href="#/todos" className="tap text-sm font-medium text-accent hover:underline">All to-dos</a>}>My to-dos</SectionTitle>
          {s.mine.length === 0 ? (
            <Card className="p-5 text-sm text-muted">
              Nothing on your list.{' '}
              <button className="inline-link font-medium text-accent underline" onClick={() => edit({ kind: 'task' })}>
                Add a to-do
              </button>
            </Card>
          ) : (
            <Card className="divide-y divide-line">
              {s.mine.slice(0, 5).map((t) => (
                <div key={t.id} className="flex items-center gap-3 p-4">
                  <TapCheckbox
                    label={`Mark "${t.title}" done`}
                    checked={false}
                    onChange={() => update('tasks', t.id, { done: true, completedAt: new Date().toISOString() })}
                  />
                  <button className="min-w-0 flex-1 text-left" onClick={() => edit({ kind: 'task', item: t })}>
                    <p className="truncate font-medium">{t.title}</p>
                    {t.dueDate && <p className={`text-sm ${t.dueDate < today ? 'text-danger' : 'text-muted'}`}>Due {relativeDay(t.dueDate, today).toLowerCase()}</p>}
                  </button>
                  {t.owner === 'other' && <Badge>{OWNER_LABELS.other}</Badge>}
                </div>
              ))}
            </Card>
          )}
        </section>

        {/* Lawyer relationship */}
        <section>
          <SectionTitle right={<a href="#/lawyer" className="tap text-sm font-medium text-accent hover:underline">Open</a>}>
            {hasLawyer ? 'You & your lawyer' : 'Questions & advice'}
          </SectionTitle>
          <Card className="p-5">
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">Open questions</dt>
                <dd className="font-serif text-2xl font-semibold">{s.openQuestions.length}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">{hasLawyer ? 'Waiting on lawyer' : 'Waiting on others'}</dt>
                <dd className="font-serif text-2xl font-semibold">{s.waitingOnLawyer.length}</dd>
              </div>
              <div className="rounded-xl bg-paper p-3">
                <dt className="text-xs text-muted">Last contact</dt>
                <dd className="font-serif text-2xl font-semibold">{s.daysSinceContact === null ? '—' : s.daysSinceContact === 0 ? 'Today' : `${s.daysSinceContact}d`}</dd>
              </div>
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button size="sm" icon={CircleHelp} onClick={() => edit({ kind: 'question' })}>
                Add question
              </Button>
              <Button size="sm" icon={PhoneCall} onClick={() => edit({ kind: 'communication' })}>
                Log a call
              </Button>
              {s.openQuestions.length > 0 && (
                <Button size="sm" variant="primary" onClick={() => navigate('lawyer', { tab: 'prep' })}>
                  Prepare for meeting
                </Button>
              )}
            </div>
          </Card>
        </section>

        {/* Costs */}
        <section>
          <SectionTitle right={<a href="#/costs" className="tap text-sm font-medium text-accent hover:underline">Details</a>}>Costs</SectionTitle>
          <Card className="p-5">
            {s.costs.charged === 0 && s.costs.paid === 0 ? (
              <p className="text-sm text-muted">
                No costs recorded.{' '}
                <button className="inline-link font-medium text-accent underline" onClick={() => edit({ kind: 'cost' })}>
                  Add a bill or payment
                </button>
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-3 gap-3">
                  <div>
                    <dt className="text-xs text-muted">Billed</dt>
                    <dd className="font-semibold">{formatMoney(s.costs.charged)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Paid</dt>
                    <dd className="font-semibold">{formatMoney(s.costs.paid)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{s.costs.balance >= 0 ? 'Still owed' : 'Credit'}</dt>
                    <dd className="font-semibold">{formatMoney(Math.abs(s.costs.balance))}</dd>
                  </div>
                </dl>
                {activeCase.budget ? (
                  <div className="mt-4">
                    <div className="flex justify-between text-xs text-muted">
                      <span>Budget used</span>
                      <span>
                        {Math.round((s.costs.charged / activeCase.budget) * 100)}% of {formatMoney(activeCase.budget)}
                      </span>
                    </div>
                    <div className="mt-1 h-2 overflow-hidden rounded-full bg-line">
                      <div
                        className={`h-full rounded-full ${s.costs.charged > activeCase.budget ? 'bg-danger' : 'bg-accent'}`}
                        style={{ width: `${Math.min(100, (s.costs.charged / activeCase.budget) * 100)}%` }}
                      />
                    </div>
                  </div>
                ) : null}
                {s.costs.questioned > 0 && (
                  <p className="mt-3 text-sm text-warn">
                    {s.costs.questioned} charge{s.costs.questioned > 1 ? 's' : ''} flagged to ask about
                  </p>
                )}
              </>
            )}
          </Card>
        </section>
      </div>

      <section>
        <SectionTitle>Quick actions</SectionTitle>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { icon: NotebookPen, label: 'Write down what happened', kind: 'journal' },
            { icon: CalendarDays, label: 'Add a date', kind: 'date' },
            { icon: ListChecks, label: hasLawyer ? 'Track a lawyer promise' : 'Add a to-do', kind: 'task', preset: hasLawyer ? { owner: 'lawyer' } : undefined },
            { icon: CircleDollarSign, label: 'Add a bill', kind: 'cost' },
          ].map((q) => (
            <button
              key={q.label}
              onClick={() => edit({ kind: q.kind, preset: q.preset } as any)}
              className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-white p-4 text-left text-sm font-medium hover:border-ink/30"
            >
              <q.icon size={20} className="text-accent" aria-hidden />
              {q.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
