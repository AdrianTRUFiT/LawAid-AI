import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Check, FileText, LifeBuoy, MessageSquareQuote, Plus, Shuffle, Trash2, Wind, X } from 'lucide-react';
import { useStore, useToast } from '../store';
import { wellnessSummary } from '../logic';
import { PRINCIPLES, Principle, SLEEP_LEVELS, STRESS_LEVELS, principleById, principleForToday } from '../wellness/principles';
import { Badge, Button, Card, Field, FormModal, IconButton, Modal, PageHeader, SectionTitle, TextArea, TextInput, useConfirm } from '../ui';
import { copyText, formatDate, todayISO, uid } from '../utils';
import { useLocation } from '../router';
import type { ControlZone, Wellness } from '../types';
import GoFurther from '../components/GoFurther';
import { buildMemberReport } from '../reports/report';
import { ReportActions, ReportView } from '../reports/ReportView';

function useWellness() {
  const { data, dispatch } = useStore();
  const w = data.wellness;
  const set = (patch: Partial<Wellness>) => dispatch({ type: 'setWellness', patch });
  return { w, set };
}

// ---------------- Check-in ----------------

export function CheckInCard({ compact }: { compact?: boolean }) {
  const { w, set } = useWellness();
  const toast = useToast();
  const today = todayISO();
  const s = wellnessSummary(w, today);
  const existing = s.todayCheckIn;
  const [editing, setEditing] = useState(!existing);
  const [stress, setStress] = useState<number>(existing?.stress ?? 0);
  const [sleep, setSleep] = useState<number>(existing?.sleep ?? 0);
  const [control, setControl] = useState(existing?.control ?? '');
  const [error, setError] = useState('');

  useEffect(() => {
    setEditing(!s.todayCheckIn);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.todayCheckIn?.id]);

  const save = () => {
    if (!stress) {
      setError('Choose how you are feeling.');
      return;
    }
    setError('');
    const entry = { id: existing?.id ?? uid(), date: today, stress, sleep: sleep || 2, control: control.trim(), note: existing?.note ?? '', createdAt: existing?.createdAt ?? new Date().toISOString() };
    set({ checkIns: [...w.checkIns.filter((c) => c.id !== entry.id), entry] });
    setEditing(false);
    toast({ tone: 'success', message: 'Check-in saved' });
  };

  if (!editing && existing) {
    const p = principleForToday(today, existing.stress);
    return (
      <Card className="p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Today's check-in</p>
            <p className="mt-1 font-serif text-xl font-semibold">
              Feeling {STRESS_LEVELS.find((x) => x.value === existing.stress)?.label.toLowerCase()}
            </p>
            {existing.control && (
              <p className="mt-1 text-sm">
                <span className="text-muted">What I can control today: </span>
                {existing.control}
              </p>
            )}
          </div>
          <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
            Update
          </Button>
        </div>
        {existing.stress >= 4 && (
          <div className="mt-4 rounded-xl bg-warn-soft p-4 text-sm text-warn">
            <p className="font-medium">It sounds like today is heavy. That's understandable.</p>
            <p className="mt-1">Try a 90-second breathing reset, and consider reaching out to someone you trust. If you are in crisis, call or text 988 (US).</p>
          </div>
        )}
        {!compact && (
          <p className="mt-4 text-sm text-muted">
            {s.streak > 1 ? `${s.streak}-day check-in streak. ` : ''}Suggested for today: <a className="font-medium text-accent underline" href={`#/steady?principle=${p.id}`}>{p.name}</a>
          </p>
        )}
      </Card>
    );
  }

  return (
    <Card className="p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-muted">Daily check-in · 30 seconds</p>
      <h2 className="mt-1 font-serif text-xl font-semibold">How are you feeling right now?</h2>
      <div role="radiogroup" aria-label="How are you feeling" className="mt-3 flex flex-wrap gap-1.5">
        {STRESS_LEVELS.map((l) => (
          <button
            key={l.value}
            role="radio"
            aria-checked={stress === l.value}
            onClick={() => setStress(l.value)}
            className={`grow whitespace-nowrap rounded-xl border px-3 py-2.5 text-sm font-medium ${stress === l.value ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/30'}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      {error && <p className="mt-2 text-sm text-danger">{error}</p>}
      <p className="mt-4 text-sm font-medium">How did you sleep?</p>
      <div role="radiogroup" aria-label="How did you sleep" className="mt-2 grid grid-cols-3 gap-1.5">
        {SLEEP_LEVELS.map((l) => (
          <button
            key={l.value}
            role="radio"
            aria-checked={sleep === l.value}
            onClick={() => setSleep(l.value)}
            className={`rounded-xl border px-2 py-2 text-sm font-medium ${sleep === l.value ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/30'}`}
          >
            {l.label}
          </button>
        ))}
      </div>
      <div className="mt-4">
        <Field label="One thing I can control today" hint="Small is fine: make one phone call, go for a walk, get to bed early.">
          {(id) => <TextInput id={id} value={control} onChange={(e) => setControl(e.target.value)} />}
        </Field>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        {existing && <Button onClick={() => setEditing(false)}>Cancel</Button>}
        <Button variant="primary" onClick={save}>
          Save check-in
        </Button>
      </div>
    </Card>
  );
}

function Trend() {
  const { w } = useWellness();
  const s = wellnessSummary(w);
  if (!w.checkIns.length) return null;
  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-semibold">Last 14 days</p>
        <p className="text-sm text-muted">
          {s.avgStress !== null ? `This week: ${STRESS_LEVELS[Math.round(s.avgStress) - 1]?.label.toLowerCase()} on average` : ''}
          {s.streak > 1 ? ` · ${s.streak}-day streak` : ''}
        </p>
      </div>
      <div className="mt-4 flex h-24 items-end gap-1" role="img" aria-label="Stress levels for the last 14 days">
        {s.last14.map(({ date, checkIn }) => (
          <div key={date} className="flex flex-1 flex-col items-center gap-1">
            <div
              className={`w-full rounded-t-md ${checkIn ? (checkIn.stress >= 4 ? 'bg-warn' : checkIn.stress === 3 ? 'bg-ink/40' : 'bg-accent') : 'bg-line/60'}`}
              style={{ height: checkIn ? `${checkIn.stress * 18}%` : '6%' }}
              title={checkIn ? `${formatDate(date)}: ${STRESS_LEVELS[checkIn.stress - 1].label}` : `${formatDate(date)}: no check-in`}
            />
          </div>
        ))}
      </div>
      <div className="mt-1 flex justify-between text-[11px] text-muted">
        <span>{formatDate(s.last14[0].date, { year: false })}</span>
        <span>Today</span>
      </div>
      <p className="mt-2 text-xs text-muted">Taller bars mean more stress. Patterns — like stress rising before court dates — are worth noticing and sharing with people who support you.</p>
    </Card>
  );
}

// ---------------- Breathing reset ----------------

export function BreathingReset({ onClose }: { onClose: () => void }) {
  // One breath = 4s in + 6s out. 9 breaths ≈ 90 seconds. State is just elapsed seconds.
  const total = 9;
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const reduce = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  const cycles = Math.floor(elapsed / 10);
  const within = elapsed % 10;
  const phase: 'in' | 'out' = within < 4 ? 'in' : 'out';
  const count = phase === 'in' ? 4 - within : 10 - within;

  useEffect(() => {
    if (cycles >= total) setRunning(false);
  }, [cycles]);

  const done = cycles >= total;
  return (
    <Modal title="90-second breathing reset" onClose={onClose}>
      <div className="flex flex-col items-center text-center">
        <div className="relative my-4 flex h-48 w-48 items-center justify-center" aria-hidden>
          <div
            className="absolute inset-0 rounded-full bg-accent-soft"
            style={{
              transform: `scale(${running ? (phase === 'in' ? 1 : 0.6) : 0.75})`,
              transition: reduce ? 'none' : `transform ${phase === 'in' ? 4 : 6}s ease-in-out`,
            }}
          />
          <div className="relative font-serif text-4xl font-semibold text-accent">{running ? count : done ? <Check size={40} /> : <Wind size={40} />}</div>
        </div>
        <p className="font-serif text-2xl font-semibold" aria-live="polite">
          {done ? 'Well done.' : running ? (phase === 'in' ? 'Breathe in gently…' : 'Breathe out slowly…') : 'Ready when you are'}
        </p>
        <p className="mt-2 max-w-sm text-sm text-muted">
          {done
            ? 'Notice how you feel now. You can repeat this any time — before a call, a hearing, or a reply.'
            : 'Relax your shoulders. In for about four seconds, out for about six. Don\'t force or hold your breath, and stop if you feel uncomfortable or dizzy.'}
        </p>
        {running && <p className="mt-2 text-xs text-muted">Breath {Math.min(cycles + 1, total)} of {total}</p>}
        <div className="mt-6 flex gap-2">
          {!running && (
            <Button
              variant="primary"
              onClick={() => {
                setElapsed(0);
                setRunning(true);
              }}
            >
              {done ? 'Go again' : 'Start'}
            </Button>
          )}
          {running && <Button onClick={() => setRunning(false)}>Pause</Button>}
          <Button variant="ghost" onClick={onClose}>
            Close
          </Button>
        </div>
        <p className="mt-6 text-xs text-muted">A wellness exercise, not medical treatment. New, severe or unexplained breathing difficulty needs medical attention.</p>
      </div>
    </Modal>
  );
}

// ---------------- Control sort ----------------

const ZONES: { id: ControlZone; label: string; help: string; tone: string }[] = [
  { id: 'control', label: 'I can control', help: 'Your actions, words, preparation, and how you take care of yourself.', tone: 'bg-accent-soft text-accent' },
  { id: 'influence', label: 'I can influence', help: 'Things you can affect by asking, preparing or negotiating — but not decide alone.', tone: 'bg-warn-soft text-warn' },
  { id: 'release', label: 'Not mine to control', help: 'Other people\'s choices, the judge\'s decision, the past. Notice them, then set them down.', tone: 'bg-ink/5 text-ink' },
];

function ControlSort({ onClose }: { onClose: () => void }) {
  const { w, set } = useWellness();
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const add = (zone: ControlZone) => {
    if (!text.trim()) {
      inputRef.current?.focus();
      return;
    }
    set({ controlItems: [...w.controlItems, { id: uid(), text: text.trim(), zone, createdAt: new Date().toISOString() }] });
    setText('');
    inputRef.current?.focus();
  };
  return (
    <Modal title="Sort what's on your mind" onClose={onClose} wide>
      <p className="text-sm text-muted">Write a worry or task, then choose where it belongs. Put your energy into the first column.</p>
      <div className="mt-4">
        <label htmlFor="worry" className="block text-sm font-medium">
          What's on your mind?
        </label>
        <input
          id="worry"
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add('control')}
          placeholder='e.g. "What the judge will decide about the house"'
          className="mt-1.5 w-full rounded-lg border border-line px-3 py-2 text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
        />
        <div className="mt-2 flex flex-wrap gap-2">
          {ZONES.map((z) => (
            <Button key={z.id} size="sm" icon={Plus} onClick={() => add(z.id)}>
              {z.label}
            </Button>
          ))}
        </div>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-3">
        {ZONES.map((z) => {
          const items = w.controlItems.filter((i) => i.zone === z.id);
          return (
            <div key={z.id} className="rounded-xl border border-line p-3">
              <p className={`inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${z.tone}`}>{z.label}</p>
              <p className="mt-1.5 text-xs text-muted">{z.help}</p>
              <ul className="mt-2 space-y-1.5">
                {items.length === 0 && <li className="text-sm text-muted/70">Nothing yet</li>}
                {items.map((i) => (
                  <li key={i.id} className="flex items-start justify-between gap-2 rounded-lg bg-paper px-2.5 py-1.5 text-sm">
                    <span className="min-w-0 [overflow-wrap:anywhere]">{i.text}</span>
                    <button
                      aria-label={`Remove "${i.text}"`}
                      className="shrink-0 rounded p-0.5 text-muted hover:text-danger"
                      onClick={() => set({ controlItems: w.controlItems.filter((x) => x.id !== i.id) })}
                    >
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          );
        })}
      </div>
    </Modal>
  );
}

// ---------------- Hard conversation prep ----------------

function ConversationForm({ onClose }: { onClose: () => void }) {
  const { w, set } = useWellness();
  const toast = useToast();
  const [v, setV] = useState({ title: '', fact: '', feeling: '', goal: '', nextAction: '', avoid: '' });
  const [err, setErr] = useState('');
  const f = (k: keyof typeof v) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setV({ ...v, [k]: e.target.value });
  return (
    <FormModal
      title="Prepare for a hard conversation"
      onClose={onClose}
      wide
      submitLabel="Save"
      onSubmit={() => {
        if (!v.title.trim()) {
          setErr('Who is the conversation with, or what is it about?');
          return;
        }
        set({ conversations: [{ id: uid(), createdAt: new Date().toISOString(), ...v, title: v.title.trim() }, ...w.conversations] });
        toast({ tone: 'success', message: 'Conversation plan saved' });
        onClose();
      }}
    >
      <p className="text-sm text-muted">Identify the fact, name the emotion, and choose the next constructive action. A few minutes of preparation can keep a hard moment from becoming a bigger problem.</p>
      <Field label="What is the conversation?" required error={err} hint='e.g. "Holiday schedule with my ex" or "Asking my lawyer about the bill"'>
        {(id) => <TextInput id={id} value={v.title} onChange={f('title')} />}
      </Field>
      <Field label="The facts" hint="What actually happened or what needs deciding — just the facts.">
        {(id) => <TextArea id={id} rows={2} value={v.fact} onChange={f('fact')} />}
      </Field>
      <Field label="What I'm feeling" hint="Naming it helps you keep it from steering the conversation.">
        {(id) => <TextInput id={id} value={v.feeling} onChange={f('feeling')} />}
      </Field>
      <Field label="What I want from this conversation">{(id) => <TextInput id={id} value={v.goal} onChange={f('goal')} />}</Field>
      <Field label="My next constructive action" hint="What I will say or do first.">
        {(id) => <TextArea id={id} rows={2} value={v.nextAction} onChange={f('nextAction')} />}
      </Field>
      <Field label="What I will avoid saying or doing" hint="Old arguments, blame, involving the children…">
        {(id) => <TextInput id={id} value={v.avoid} onChange={f('avoid')} />}
      </Field>
    </FormModal>
  );
}

// ---------------- Principle detail ----------------

function PrincipleModal({ p, onClose }: { p: Principle; onClose: () => void }) {
  const { w, set } = useWellness();
  const toast = useToast();
  const today = todayISO();
  const [reflection, setReflection] = useState(w.reflections[p.id] ?? '');
  const doneToday = w.practices.some((x) => x.principleId === p.id && x.date === today);
  const times = w.practices.filter((x) => x.principleId === p.id).length;
  const saveReflection = () => set({ reflections: { ...w.reflections, [p.id]: reflection } });
  return (
    <Modal
      title={p.name}
      onClose={() => {
        if (reflection !== (w.reflections[p.id] ?? '')) saveReflection();
        onClose();
      }}
      wide
      footer={
        <>
          <span className="mr-auto self-center text-sm text-muted">{times ? `Practiced ${times} time${times > 1 ? 's' : ''}` : 'Not practiced yet'}</span>
          <Button
            variant="primary"
            icon={Check}
            disabled={doneToday}
            onClick={() => {
              saveReflection();
              set({ practices: [...w.practices, { id: uid(), principleId: p.id, date: today, createdAt: new Date().toISOString() }] });
              toast({ tone: 'success', message: `Nice work — ${p.name} practiced` });
            }}
          >
            {doneToday ? 'Practiced today' : 'I practiced this today'}
          </Button>
        </>
      }
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Principle {p.number} of 12 · TRUFiT Under Pressure</p>
      <p className="mt-2 font-serif text-lg italic">“{p.angle}”</p>
      <p className="mt-3">{p.meaning}</p>
      <p className="mt-3 text-sm">
        <span className="font-semibold">When it helps: </span>
        <span className="text-muted">{p.whenItHelps}</span>
      </p>
      <div className="mt-5 rounded-xl bg-paper p-4">
        <p className="font-semibold">Practice: {p.practice.title}</p>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm">
          {p.practice.steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
      <div className="mt-5">
        <Field label={`Reflect: ${p.reflect}`} hint="Private to this device. Saved automatically when you close.">
          {(id) => <TextArea id={id} rows={3} value={reflection} onChange={(e) => setReflection(e.target.value)} />}
        </Field>
      </div>
      {p.boundary && <p className="mt-4 rounded-lg border border-line px-3 py-2 text-sm text-muted">{p.boundary}</p>}
    </Modal>
  );
}

// ---------------- Support ----------------

export function SupportCard() {
  return (
    <Card className="p-5">
      <div className="flex gap-3">
        <LifeBuoy size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
        <div className="text-sm">
          <p className="font-semibold">If you need more support</p>
          <p className="mt-1 text-muted">
            These tools support your wellbeing and organization. They are not therapy, counseling or medical care, and they don't replace a licensed professional.
          </p>
          <ul className="mt-3 space-y-1.5">
            <li>
              <strong>In crisis or thinking about harming yourself?</strong> Call or text <a className="font-semibold text-accent underline" href="tel:988">988</a> (Suicide & Crisis Lifeline, US).
            </li>
            <li>
              <strong>In danger right now?</strong> Call <a className="font-semibold text-accent underline" href="tel:911">911</a>.
            </li>
            <li>
              <strong>Abuse or feeling unsafe at home?</strong> National Domestic Violence Hotline: <a className="font-semibold text-accent underline" href="tel:18007997233">1-800-799-7233</a> or text START to 88788.
            </li>
            <li>Outside the US, contact your local emergency number or crisis line.</li>
            <li>A licensed counselor or therapist can help you work through stress, grief and big life changes. Many offer sliding-scale fees.</li>
          </ul>
        </div>
      </div>
    </Card>
  );
}

// ---------------- Page ----------------

export default function Steady() {
  const { w, set } = useWellness();
  const confirm = useConfirm();
  const { params } = useLocation();
  const today = todayISO();
  const s = useMemo(() => wellnessSummary(w, today), [w, today]);
  const [open, setOpen] = useState<null | 'breathe' | 'sort' | 'conversation'>(null);
  const [principle, setPrinciple] = useState<Principle | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const { data, activeCase } = useStore();

  useEffect(() => {
    const id = params.get('principle');
    const tool = params.get('tool');
    if (id && principleById(id)) setPrinciple(principleById(id)!);
    if (tool === 'breathe' || tool === 'sort' || tool === 'conversation') setOpen(tool);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.toString()]);

  const clearParams = () => {
    if (params.toString()) window.history.replaceState(null, '', '#/steady');
  };
  const suggested = principleForToday(today, s.todayCheckIn?.stress);
  const control = w.controlItems.filter((i) => i.zone === 'control');

  return (
    <div className="space-y-8">
      <PageHeader
        title="Stay steady"
        subtitle="TRUFiT Performance Wellness tools to help you manage pressure, focus on what you can control, and keep moving forward."
        actions={
          <Button icon={FileText} onClick={() => setReportOpen(true)}>
            My Performance Wellness Report
          </Button>
        }
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
        <CheckInCard />
        <Trend />
        {!w.checkIns.length && (
          <Card className="p-5">
            <p className="text-sm font-semibold">Why check in?</p>
            <p className="mt-1 text-sm text-muted">
              Thirty seconds a day helps you notice how pressure builds — for example before court dates or after calls — so you can plan for it instead of being caught off guard.
            </p>
          </Card>
        )}
      </div>

      <section>
        <SectionTitle>Quick tools</SectionTitle>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { id: 'breathe' as const, icon: Wind, title: '90-second reset', body: 'A guided breathing pause before a call, a hearing, or a reply.' },
            { id: 'sort' as const, icon: Shuffle, title: 'What can I control?', body: `Sort worries into what you control, influence, or can let go.${w.controlItems.length ? ` (${w.controlItems.length} sorted)` : ''}` },
            { id: 'conversation' as const, icon: MessageSquareQuote, title: 'Prepare for a hard conversation', body: 'Facts, feelings, goal and your next constructive action.' },
          ].map((t) => (
            <button key={t.id} onClick={() => setOpen(t.id)} className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-white p-4 text-left hover:border-ink/30">
              <t.icon size={22} className="text-accent" aria-hidden />
              <span className="font-medium">{t.title}</span>
              <span className="text-sm text-muted">{t.body}</span>
            </button>
          ))}
        </div>
        {control.length > 0 && (
          <Card className="mt-3 p-4">
            <p className="text-sm font-semibold">Focus on what you can control</p>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-sm">
              {control.slice(0, 5).map((c) => (
                <li key={c.id}>{c.text}</li>
              ))}
            </ul>
          </Card>
        )}
        {w.conversations.length > 0 && (
          <div className="mt-3 space-y-2">
            {w.conversations.slice(0, 3).map((c) => (
              <Card key={c.id} className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 text-sm">
                    <p className="font-semibold">{c.title}</p>
                    {c.goal && <p className="text-muted">Goal: {c.goal}</p>}
                    {c.nextAction && <p>First: {c.nextAction}</p>}
                    {c.avoid && <p className="text-muted">Avoid: {c.avoid}</p>}
                  </div>
                  <IconButton
                    label={`Delete plan "${c.title}"`}
                    icon={Trash2}
                    onClick={async () => {
                      if (await confirm({ title: 'Delete this conversation plan?', body: 'This cannot be undone.', confirmLabel: 'Delete', danger: true }))
                        set({ conversations: w.conversations.filter((x) => x.id !== c.id) });
                    }}
                  />
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="principles-title">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 id="principles-title" className="font-serif text-2xl font-semibold">
              The 12 Under Pressure principles
            </h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              From the TRUFiT Performance Wellness framework by Adrian TRUFiT. Each one is a short idea, a two-minute practice and a question to reflect on.
            </p>
          </div>
          <Badge tone="accent">
            {s.practicedCount} of 12 practiced
          </Badge>
        </div>
        <Card className="mb-3 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="text-sm">
            <span className="font-semibold">Suggested today: </span>
            {suggested.name} — <span className="text-muted">{suggested.angle}</span>
          </div>
          <Button size="sm" variant="primary" onClick={() => setPrinciple(suggested)}>
            Start <ArrowRight size={15} aria-hidden />
          </Button>
        </Card>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {PRINCIPLES.map((p) => (
            <button
              key={p.id}
              onClick={() => setPrinciple(p)}
              className="flex items-start gap-3 rounded-2xl border border-line bg-white p-4 text-left hover:border-ink/30"
            >
              <span
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${s.practicedIds.has(p.id) ? 'bg-accent text-white' : 'bg-paper text-ink'}`}
                aria-hidden
              >
                {s.practicedIds.has(p.id) ? <Check size={15} /> : p.number}
              </span>
              <span className="min-w-0">
                <span className="block font-medium">{p.name}</span>
                <span className="block text-sm text-muted">{p.angle}</span>
              </span>
            </button>
          ))}
        </div>
      </section>

      <GoFurther />
      <SupportCard />

      {open === 'breathe' && (
        <BreathingReset
          onClose={() => {
            setOpen(null);
            clearParams();
          }}
        />
      )}
      {open === 'sort' && (
        <ControlSort
          onClose={() => {
            setOpen(null);
            clearParams();
          }}
        />
      )}
      {open === 'conversation' && (
        <ConversationForm
          onClose={() => {
            setOpen(null);
            clearParams();
          }}
        />
      )}
      {reportOpen && (
        <Modal title="My Performance Wellness Report" onClose={() => setReportOpen(false)} wide footer={<ReportActions report={buildMemberReport(data, activeCase?.id ?? null)} />}>
          <ReportView report={buildMemberReport(data, activeCase?.id ?? null)} />
        </Modal>
      )}
      {principle && (
        <PrincipleModal
          p={principle}
          onClose={() => {
            setPrinciple(null);
            clearParams();
          }}
        />
      )}
    </div>
  );
}

