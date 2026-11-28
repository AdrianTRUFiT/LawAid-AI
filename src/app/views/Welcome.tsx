import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, CalendarDays, FileText, MessageSquareText, Scale, ShieldCheck } from 'lucide-react';
import { useStore } from '../store';
import { Button, Card, Checkbox, Field, TextInput } from '../ui';
import { CaseDraft, CaseFields, caseToDraft, validateCase } from '../forms';
import { navigate } from '../router';
import { isValidISODate, uid } from '../utils';

export default function Welcome() {
  const { data, dispatch } = useStore();
  const [step, setStep] = useState(data.profile.disclaimerAcceptedAt ? 1 : 0);
  const [name, setName] = useState(data.profile.name);
  const [agreed, setAgreed] = useState(!!data.profile.disclaimerAcceptedAt);
  const [draft, setDraft] = useState<CaseDraft>(caseToDraft());
  const [caseErrors, setCaseErrors] = useState<Record<string, string>>({});
  const [lawyer, setLawyer] = useState({ name: '', organization: '', phone: '', email: '' });
  const [next, setNext] = useState({ title: '', date: '' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const finish = () => {
    const err: Record<string, string> = {};
    if (next.date && !isValidISODate(next.date)) err.date = 'Please enter a valid date.';
    if (next.date && !next.title.trim()) err.title = 'What is this date for?';
    if (lawyer.email.trim() && !/^\S+@\S+\.\S+$/.test(lawyer.email.trim())) err.email = 'That email address does not look right.';
    setErrors(err);
    if (Object.keys(err).length) return;

    const r = validateCase(draft);
    if (!r.value) return;
    const now = new Date().toISOString();
    const caseId = uid();
    dispatch({ type: 'createCase', case: { ...r.value, id: caseId, createdAt: now } });
    if (lawyer.name.trim()) {
      dispatch({
        type: 'add',
        key: 'contacts',
        item: { id: uid(), caseId, createdAt: now, role: 'my_lawyer', notes: '', ...lawyer, name: lawyer.name.trim(), email: lawyer.email.trim() },
      });
    }
    if (next.date) {
      dispatch({
        type: 'add',
        key: 'dates',
        item: { id: uid(), caseId, createdAt: now, title: next.title.trim(), kind: 'hearing', date: next.date, time: '', location: '', notes: '' },
      });
    }
    navigate('home');
  };

  return (
    <div className="min-h-screen bg-paper px-4 py-10">
      <div className="mx-auto max-w-2xl">
        <div className="mb-8 flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white">
            <Scale size={19} aria-hidden />
          </span>
          <span className="font-serif text-2xl font-semibold">LawAidAI</span>
        </div>

        <ol className="mb-6 flex gap-2" aria-label="Setup progress">
          {['Welcome', 'Your case', 'Key details'].map((l, i) => (
            <li key={l} className="flex-1">
              <div className={`h-1.5 rounded-full ${i <= step ? 'bg-ink' : 'bg-line'}`} />
              <span className={`mt-1.5 block text-xs ${i === step ? 'font-semibold text-ink' : 'text-muted'}`}>{l}</span>
            </li>
          ))}
        </ol>

        {step === 0 && (
          <Card className="p-6 sm:p-8">
            <h1 className="font-serif text-3xl font-semibold leading-tight">Being involved in a legal case is stressful. Let's make it easier to manage.</h1>
            <p className="mt-3 text-muted">
              LawAidAI is a private place to keep track of everything about your case — so you always know what's next, what you're waiting on, and what to ask
              your lawyer.
            </p>
            <ul className="mt-6 grid gap-3 sm:grid-cols-3">
              {[
                { icon: CalendarDays, t: 'Never miss a date', d: 'Hearings, deadlines and meetings in one place.' },
                { icon: MessageSquareText, t: 'Work well with your lawyer', d: 'Questions, call notes and follow-ups.' },
                { icon: FileText, t: 'Keep your records', d: 'Documents, costs and what happened.' },
              ].map(({ icon: Icon, t, d }) => (
                <li key={t} className="rounded-xl bg-paper p-4">
                  <Icon size={20} className="text-accent" aria-hidden />
                  <p className="mt-2 font-medium">{t}</p>
                  <p className="text-sm text-muted">{d}</p>
                </li>
              ))}
            </ul>
            <div className="mt-6 space-y-4">
              <Field label="What should we call you?" hint="Optional">
                {(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} autoComplete="given-name" />}
              </Field>
              <div className="flex gap-3 rounded-xl border border-line bg-paper/70 p-4 text-sm">
                <ShieldCheck size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                <div className="space-y-1.5 text-muted">
                  <p>
                    <strong className="text-ink">Your information stays on this device.</strong> Nothing is sent to us or anyone else. Use Settings → Backup to keep a copy.
                  </p>
                  <p>
                    <strong className="text-ink">LawAidAI is not a lawyer.</strong> It helps you stay organized and understand common terms, but it does not give legal
                    advice. Always rely on your lawyer or the court for advice about your situation.
                  </p>
                </div>
              </div>
              <Checkbox label="I understand LawAidAI is an organizing tool, not legal advice" checked={agreed} onChange={setAgreed} />
            </div>
            <div className="mt-6 flex justify-end">
              <Button
                variant="primary"
                disabled={!agreed}
                onClick={() => {
                  dispatch({ type: 'setProfile', patch: { name: name.trim(), disclaimerAcceptedAt: new Date().toISOString() } });
                  setStep(1);
                }}
              >
                Get started <ArrowRight size={17} aria-hidden />
              </Button>
            </div>
          </Card>
        )}

        {step === 1 && (
          <Card className="p-6 sm:p-8">
            <h1 className="font-serif text-2xl font-semibold">Tell us about your case</h1>
            <p className="mt-1 mb-6 text-muted">Only the name is required. You can fill in or change anything later.</p>
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                const r = validateCase(draft);
                setCaseErrors(r.errors);
                if (r.value) setStep(2);
              }}
            >
              <CaseFields v={draft} setV={setDraft} errors={caseErrors} />
              <div className="flex justify-between pt-2">
                {data.cases.length > 0 ? (
                  <Button onClick={() => navigate('home')}>Cancel</Button>
                ) : (
                  <Button variant="ghost" onClick={() => setStep(0)}>
                    <ArrowLeft size={17} aria-hidden /> Back
                  </Button>
                )}
                <Button variant="primary" type="submit">
                  Continue <ArrowRight size={17} aria-hidden />
                </Button>
              </div>
            </form>
          </Card>
        )}

        {step === 2 && (
          <Card className="p-6 sm:p-8">
            <h1 className="font-serif text-2xl font-semibold">Two quick things that help the most</h1>
            <p className="mt-1 mb-6 text-muted">Skip either one if you don't have it handy.</p>
            <form
              noValidate
              className="space-y-6"
              onSubmit={(e) => {
                e.preventDefault();
                finish();
              }}
            >
              {draft.representation === 'lawyer' && (
                <fieldset className="space-y-3">
                  <legend className="mb-2 font-medium">Your lawyer</legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Field label="Name">{(id) => <TextInput id={id} value={lawyer.name} onChange={(e) => setLawyer({ ...lawyer, name: e.target.value })} />}</Field>
                    <Field label="Firm">
                      {(id) => <TextInput id={id} value={lawyer.organization} onChange={(e) => setLawyer({ ...lawyer, organization: e.target.value })} />}
                    </Field>
                    <Field label="Phone">
                      {(id) => <TextInput id={id} type="tel" value={lawyer.phone} onChange={(e) => setLawyer({ ...lawyer, phone: e.target.value })} />}
                    </Field>
                    <Field label="Email" error={errors.email}>
                      {(id) => <TextInput id={id} type="email" value={lawyer.email} onChange={(e) => setLawyer({ ...lawyer, email: e.target.value })} />}
                    </Field>
                  </div>
                </fieldset>
              )}
              <fieldset className="space-y-3">
                <legend className="mb-2 font-medium">Your next important date</legend>
                <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
                  <Field label="What is it?" error={errors.title} hint='e.g. "First hearing"'>
                    {(id) => <TextInput id={id} value={next.title} onChange={(e) => setNext({ ...next, title: e.target.value })} />}
                  </Field>
                  <Field label="Date" error={errors.date}>
                    {(id) => <TextInput id={id} type="date" value={next.date} onChange={(e) => setNext({ ...next, date: e.target.value })} />}
                  </Field>
                </div>
              </fieldset>
              <div className="flex justify-between pt-2">
                <Button variant="ghost" onClick={() => setStep(1)}>
                  <ArrowLeft size={17} aria-hidden /> Back
                </Button>
                <Button variant="primary" type="submit">
                  Go to my case <ArrowRight size={17} aria-hidden />
                </Button>
              </div>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
