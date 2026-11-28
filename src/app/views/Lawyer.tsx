import React, { useMemo, useState } from 'react';
import {
  CircleHelp,
  Copy,
  Mail,
  MessageSquareText,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Printer,
  UserPlus,
  Hourglass,
  CheckCircle2,
} from 'lucide-react';
import { useStore, useToast } from '../store';
import { buildMeetingAgenda, forCase, homeSummary } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, Checkbox, EmptyState, PageHeader, SectionTitle, Segmented } from '../ui';
import { COMM_METHOD_LABELS } from '../labels';
import { copyText, formatDate, initials, relativeDay, todayISO } from '../utils';
import { navigate, useLocation } from '../router';
import { useFocusFromRoute } from '../hooks';

type Tab = 'overview' | 'questions' | 'log' | 'prep';

export default function Lawyer() {
  const { data, activeCase, update } = useStore();
  const edit = useEditor();
  const { params } = useLocation();
  const paramTab = params.get('tab') as Tab | null;
  const [tabState, setTab] = useState<Tab>('overview');
  const focusId = params.get('focus');
  const today = todayISO();
  const caseId = activeCase?.id ?? null;

  const questions = forCase(data, 'questions', caseId);
  const comms = forCase(data, 'communications', caseId).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const contacts = forCase(data, 'contacts', caseId);

  // Deep links (?tab= or ?focus=) choose the tab.
  let tab = paramTab ?? tabState;
  if (!paramTab && focusId) {
    if (questions.some((q) => q.id === focusId)) tab = 'questions';
    else if (comms.some((c) => c.id === focusId)) tab = 'log';
  }
  const switchTab = (t: Tab) => {
    setTab(t);
    if (paramTab || focusId) window.history.replaceState(null, '', '#/lawyer');
    if (paramTab || focusId) window.dispatchEvent(new HashChangeEvent('hashchange'));
  };
  useFocusFromRoute(true);

  if (!activeCase) return null;
  const s = homeSummary(data, activeCase.id, today);
  const hasLawyer = activeCase.representation === 'lawyer';
  const lawyer = s.lawyer;
  const staff = contacts.filter((c) => c.role === 'legal_staff');
  const openQ = questions.filter((q) => !q.answered).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const answeredQ = questions.filter((q) => q.answered).sort((a, b) => (b.answeredOn ?? '').localeCompare(a.answeredOn ?? ''));

  return (
    <div>
      <PageHeader
        title={hasLawyer ? 'My lawyer' : 'Questions & advice'}
        subtitle={
          hasLawyer
            ? 'Keep track of your questions, what was said, and what your lawyer promised — so meetings are productive and nothing slips.'
            : 'Keep track of questions you need answered and any conversations with the court, legal aid, or advisers.'
        }
        actions={
          <>
            <Button icon={CircleHelp} onClick={() => edit({ kind: 'question' })}>
              Add question
            </Button>
            <Button variant="primary" icon={PhoneCall} onClick={() => edit({ kind: 'communication' })}>
              Log a conversation
            </Button>
          </>
        }
      />

      <div className="mb-6 overflow-x-auto no-print">
        <Segmented<Tab>
          label="Sections"
          value={tab}
          onChange={switchTab}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'questions', label: 'Questions', count: openQ.length },
            { value: 'log', label: 'Conversation log', count: comms.length },
            { value: 'prep', label: 'Meeting prep' },
          ]}
        />
      </div>

      {tab === 'overview' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.2fr] [&>*]:min-w-0">
          <section>
            <SectionTitle>{hasLawyer ? 'Contact' : 'Who helps you'}</SectionTitle>
            {lawyer ? (
              <Card className="p-5">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-ink font-semibold text-white">{initials(lawyer.name)}</div>
                  <div className="min-w-0 flex-1">
                    <p className="font-serif text-xl font-semibold">{lawyer.name}</p>
                    {lawyer.organization && <p className="text-muted">{lawyer.organization}</p>}
                  </div>
                  <button aria-label="Edit lawyer details" className="rounded-lg p-2 text-muted hover:bg-ink/5" onClick={() => edit({ kind: 'contact', item: lawyer })}>
                    <Pencil size={16} />
                  </button>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {lawyer.phone && (
                    <a href={`tel:${lawyer.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-paper">
                      <Phone size={16} aria-hidden /> {lawyer.phone}
                    </a>
                  )}
                  {lawyer.email && (
                    <a href={`mailto:${lawyer.email}`} className="inline-flex items-center gap-2 rounded-lg border border-line px-3 py-2 text-sm font-medium hover:bg-paper">
                      <Mail size={16} aria-hidden /> Email
                    </a>
                  )}
                </div>
                {lawyer.notes && <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{lawyer.notes}</p>}
                {staff.length > 0 && (
                  <div className="mt-4 border-t border-line pt-3 text-sm">
                    <p className="mb-1 font-medium">Their office</p>
                    {staff.map((p) => (
                      <p key={p.id} className="text-muted [overflow-wrap:anywhere]">
                        {p.name}
                        {p.phone && ` · ${p.phone}`}
                        {p.email && ` · ${p.email}`}
                      </p>
                    ))}
                  </div>
                )}
                <p className="mt-4 text-sm text-muted">
                  Last conversation:{' '}
                  <strong className="text-ink">{s.lastContact ? `${formatDate(s.lastContact.date)} (${relativeDay(s.lastContact.date, today).toLowerCase()})` : 'none logged yet'}</strong>
                </p>
              </Card>
            ) : hasLawyer ? (
              <Card className="p-5">
                <p className="text-muted">Add your lawyer's details so you can call or email them in one tap.</p>
                <Button className="mt-3" icon={UserPlus} variant="primary" onClick={() => edit({ kind: 'contact', preset: { role: 'my_lawyer' } })}>
                  Add my lawyer
                </Button>
              </Card>
            ) : (
              <Card className="space-y-3 p-5 text-sm">
                <p className="font-medium">Representing yourself? You don't have to do it alone.</p>
                <ul className="list-disc space-y-1.5 pl-5 text-muted">
                  <li>Most courts have a self-help center or family law facilitator who can explain forms and procedures for free.</li>
                  <li>Legal aid organizations offer free help to people who qualify based on income.</li>
                  <li>Your state or local bar association runs a lawyer referral service, often with low-cost first consultations.</li>
                  <li>Some lawyers offer “limited scope” help — reviewing documents or coaching you for one hearing.</li>
                </ul>
                <Button size="sm" icon={UserPlus} onClick={() => edit({ kind: 'contact', preset: { role: 'other' } })}>
                  Add someone who is helping you
                </Button>
              </Card>
            )}
          </section>

          <section>
            <SectionTitle right={<Button size="sm" variant="ghost" icon={Plus} onClick={() => edit({ kind: 'task', preset: { owner: 'lawyer' } })}>Track a promise</Button>}>
              {hasLawyer ? 'Waiting on my lawyer' : 'Waiting on others'}
            </SectionTitle>
            {s.waitingOnLawyer.length === 0 ? (
              <Card className="p-5 text-sm text-muted">
                {hasLawyer
                  ? 'When your lawyer says they will do something (“I’ll send the draft by Friday”), track it here so you know when to follow up.'
                  : 'Nothing you are waiting on.'}
              </Card>
            ) : (
              <Card className="divide-y divide-line">
                {s.waitingOnLawyer.map(({ task, overdue, daysWaiting }) => (
                  <div key={task.id} className="flex items-center gap-3 p-4">
                    <Hourglass size={18} className={overdue ? 'text-danger' : 'text-muted'} aria-hidden />
                    <button className="min-w-0 flex-1 text-left" onClick={() => edit({ kind: 'task', item: task })}>
                      <p className="font-medium">{task.title}</p>
                      <p className={`text-sm ${overdue ? 'text-danger' : 'text-muted'}`}>
                        {task.dueDate ? `Expected ${formatDate(task.dueDate)}${overdue ? ' — past due' : ''}` : `Waiting ${daysWaiting} day${daysWaiting === 1 ? '' : 's'}`}
                      </p>
                    </button>
                    <Button size="sm" icon={CheckCircle2} onClick={() => update('tasks', task.id, { done: true, completedAt: new Date().toISOString() })}>
                      Received
                    </Button>
                  </div>
                ))}
              </Card>
            )}

            <div className="mt-6">
              <SectionTitle right={comms.length > 3 && <Button size="sm" variant="ghost" onClick={() => switchTab('log')}>See all</Button>}>Recent conversations</SectionTitle>
              {comms.length === 0 ? (
                <Card className="p-5 text-sm text-muted">After each call, email, or meeting, take 30 seconds to log what was said. It's the best record you can have.</Card>
              ) : (
                <Card className="divide-y divide-line">
                  {comms.slice(0, 3).map((m) => (
                    <CommRow key={m.id} m={m} contactName={contacts.find((c) => c.id === m.contactId)?.name} onEdit={() => edit({ kind: 'communication', item: m })} />
                  ))}
                </Card>
              )}
            </div>
          </section>
        </div>
      )}

      {tab === 'questions' && (
        <div className="space-y-6">
          {questions.length === 0 ? (
            <EmptyState
              icon={CircleHelp}
              title="No questions yet"
              body="Write questions down as soon as you think of them. When you meet with your lawyer, you'll have them all in one place."
              action={
                <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'question' })}>
                  Add a question
                </Button>
              }
            />
          ) : (
            <>
              <section>
                <SectionTitle>Still to ask ({openQ.length})</SectionTitle>
                {openQ.length === 0 ? (
                  <Card className="p-5 text-sm text-muted">All your questions have answers.</Card>
                ) : (
                  <Card className="divide-y divide-line">
                    {openQ.map((q) => (
                      <div key={q.id} id={`item-${q.id}`} className="flex items-start gap-3 rounded-2xl p-4 transition-shadow">
                        <CircleHelp size={18} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                        <p className="min-w-0 flex-1 whitespace-pre-wrap">{q.text}</p>
                        <Button size="sm" onClick={() => edit({ kind: 'question', item: q })}>
                          Add answer
                        </Button>
                      </div>
                    ))}
                  </Card>
                )}
              </section>
              {answeredQ.length > 0 && (
                <section>
                  <SectionTitle>Answered ({answeredQ.length})</SectionTitle>
                  <Card className="divide-y divide-line">
                    {answeredQ.map((q) => (
                      <button key={q.id} id={`item-${q.id}`} className="block w-full rounded-2xl p-4 text-left transition-shadow hover:bg-paper/60" onClick={() => edit({ kind: 'question', item: q })}>
                        <p className="font-medium">{q.text}</p>
                        {q.answer && <p className="mt-1 whitespace-pre-wrap text-sm text-muted">{q.answer}</p>}
                        {q.answeredOn && <p className="mt-1 text-xs text-muted">Answered {formatDate(q.answeredOn)}</p>}
                      </button>
                    ))}
                  </Card>
                </section>
              )}
            </>
          )}
        </div>
      )}

      {tab === 'log' &&
        (comms.length === 0 ? (
          <EmptyState
            icon={MessageSquareText}
            title="No conversations logged"
            body="Logging calls, emails, and meetings helps you remember advice, spot gaps in communication, and check bills."
            action={
              <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'communication' })}>
                Log a conversation
              </Button>
            }
          />
        ) : (
          <Card className="divide-y divide-line">
            {comms.map((m) => (
              <CommRow key={m.id} m={m} contactName={contacts.find((c) => c.id === m.contactId)?.name} onEdit={() => edit({ kind: 'communication', item: m })} full />
            ))}
          </Card>
        ))}

      {tab === 'prep' && <MeetingPrep />}
    </div>
  );
}

function CommRow({ m, contactName, onEdit, full }: { m: any; contactName?: string; onEdit: () => void; full?: boolean }) {
  return (
    <button id={`item-${m.id}`} className="block w-full rounded-2xl p-4 text-left transition-shadow hover:bg-paper/60" onClick={onEdit}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <Badge>{COMM_METHOD_LABELS[m.method as keyof typeof COMM_METHOD_LABELS]}</Badge>
        <span className="font-medium">{formatDate(m.date)}</span>
        {contactName && <span className="text-muted">with {contactName}</span>}
        <span className="text-muted">· {m.initiatedBy === 'me' ? 'I reached out' : 'They reached out'}</span>
        {m.minutes ? <span className="text-muted">· {m.minutes} min</span> : null}
      </div>
      <p className={`mt-1.5 whitespace-pre-wrap text-sm ${full ? '' : 'line-clamp-2'}`}>{m.summary}</p>
    </button>
  );
}

function MeetingPrep() {
  const { data, activeCase } = useStore();
  const toast = useToast();
  const caseId = activeCase!.id;
  const openQ = forCase(data, 'questions', caseId).filter((q) => !q.answered);
  const s = homeSummary(data, caseId);
  const flagged = forCase(data, 'costs', caseId).filter((c) => c.questioned && c.kind === 'charge');
  const [picked, setPicked] = useState<string[]>(() => openQ.map((q) => q.id));
  const [opts, setOpts] = useState({ includeWaiting: true, includeDates: true, includeRecent: true, includeCosts: true });
  const agenda = useMemo(() => buildMeetingAgenda(data, caseId, { questionIds: picked, ...opts }), [data, caseId, picked, opts]);
  const lawyerEmail = s.lawyer?.email;

  return (
    <div className="grid grid-cols-1 gap-6 md:grid-cols-[1fr_1.1fr] [&>*]:min-w-0">
      <div className="space-y-6 no-print">
        <Card className="p-5">
          <h2 className="font-serif text-xl font-semibold">Get the most out of your next meeting</h2>
          <p className="mt-1 text-sm text-muted">
            Lawyer time is expensive. Sending an agenda ahead of time helps your lawyer prepare and makes sure your questions get answered.
          </p>
          <div className="mt-5 space-y-3">
            <p className="text-sm font-semibold">Questions to include</p>
            {openQ.length === 0 ? (
              <p className="text-sm text-muted">
                No open questions.{' '}
                <button className="inline-link font-medium text-accent underline" onClick={() => navigate('lawyer', { tab: 'questions' })}>
                  Add some
                </button>
              </p>
            ) : (
              openQ.map((q) => (
                <Checkbox
                  key={q.id}
                  label={q.text}
                  checked={picked.includes(q.id)}
                  onChange={(on) => setPicked(on ? [...picked, q.id] : picked.filter((x) => x !== q.id))}
                />
              ))
            )}
          </div>
          <div className="mt-5 space-y-3 border-t border-line pt-4">
            <p className="text-sm font-semibold">Also include</p>
            <Checkbox label={`Items I'm waiting on (${s.waitingOnLawyer.length})`} checked={opts.includeWaiting} onChange={(v) => setOpts({ ...opts, includeWaiting: v })} />
            <Checkbox label={`Upcoming dates (${s.upcoming.length})`} checked={opts.includeDates} onChange={(v) => setOpts({ ...opts, includeDates: v })} />
            <Checkbox label="What has happened since we last spoke" checked={opts.includeRecent} onChange={(v) => setOpts({ ...opts, includeRecent: v })} />
            <Checkbox label={`Billing questions (${flagged.length})`} checked={opts.includeCosts} onChange={(v) => setOpts({ ...opts, includeCosts: v })} />
          </div>
        </Card>
        <Card className="p-5 text-sm">
          <p className="font-semibold">After the meeting</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">
            <li>Write the answers under each question.</li>
            <li>Log the meeting and list anything your lawyer promised to do.</li>
            <li>Add any new dates and to-dos.</li>
          </ul>
        </Card>
      </div>
      <div>
        <div className="mb-3 flex flex-wrap gap-2 no-print">
          <Button
            icon={Copy}
            onClick={async () => toast((await copyText(agenda)) ? { tone: 'success', message: 'Agenda copied' } : { tone: 'error', message: 'Could not copy — select the text and copy it manually' })}
          >
            Copy
          </Button>
          <a
            className="inline-flex items-center gap-2 rounded-lg border border-line bg-white px-4 py-2.5 text-sm font-medium hover:bg-paper"
            href={`mailto:${lawyerEmail ?? ''}?subject=${encodeURIComponent(`Agenda for our next meeting — ${activeCase!.name}`)}&body=${encodeURIComponent(agenda)}`}
          >
            <Mail size={17} aria-hidden /> {lawyerEmail ? 'Email to my lawyer' : 'Email'}
          </a>
          <Button icon={Printer} onClick={() => window.print()}>
            Print
          </Button>
        </div>
        <Card className="p-5">
          <pre className="print-area whitespace-pre-wrap font-sans text-sm leading-relaxed" aria-label="Agenda preview">
            {agenda}
          </pre>
        </Card>
      </div>
    </div>
  );
}
