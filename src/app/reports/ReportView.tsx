import React, { useState } from 'react';
import { Download, Mail, Printer } from 'lucide-react';
import { Button, Card, Checkbox, Field, TextInput } from '../ui';
import { REPORT_DISCLAIMER, Report, renderReportHTML, reportFileName } from './report';
import { downloadBlob, formatDate } from '../utils';
import { api } from '../access';

export function downloadReport(r: Report) {
  downloadBlob(new Blob([renderReportHTML(r)], { type: 'text/html' }), reportFileName(r));
}

export function printReport(r: Report): boolean {
  const w = window.open('', '_blank');
  if (!w) return false;
  w.document.write(renderReportHTML(r));
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 250);
  return true;
}

export function ReportActions({ report }: { report: Report }) {
  const [blocked, setBlocked] = useState(false);
  return (
    <div className="flex flex-wrap gap-2">
      <Button icon={Download} onClick={() => downloadReport(report)}>
        Download report
      </Button>
      <Button icon={Printer} onClick={() => setBlocked(!printReport(report))}>
        Print / Save as PDF
      </Button>
      {blocked && <p className="w-full text-sm text-warn">Your browser blocked the print window. Use Download instead.</p>}
    </div>
  );
}

export function ReportView({ report }: { report: Report }) {
  const r = report;
  return (
    <Card className="overflow-hidden" data-testid="report">
      <div className="border-b-2 border-ink px-5 pb-3 pt-5 sm:px-6">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">TRUFiT Performance Wellness · LawAid AI</p>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="font-serif text-2xl font-semibold">{r.title}</h2>
            <p className="text-muted">{r.subtitle}</p>
          </div>
          <p className="text-sm text-muted">
            {r.preparedFor ? `Prepared for ${r.preparedFor} · ` : ''}
            {formatDate(r.date)}
          </p>
        </div>
      </div>
      <div className="space-y-5 px-5 py-5 sm:px-6">
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">What you told us</h3>
          <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
            {r.answers.map((x) => (
              <div key={x.q}>
                <dt className="text-muted">{x.q}</dt>
                <dd className="font-medium">{x.a}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Awareness</h3>
          <p className="mt-1">{r.awareness}</p>
        </section>
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Perspective</h3>
          <p className="mt-1">{r.perspective}</p>
        </section>
        <section className="rounded-xl bg-paper p-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Your Under Pressure principle</h3>
          <p className="mt-1 font-serif text-lg font-semibold">{r.principle.name}</p>
          <p className="italic text-ink-soft">“{r.principle.angle}”</p>
          <p className="mt-2 text-sm font-semibold">Practice — {r.principle.practiceTitle}</p>
          <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm">
            {r.principle.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
          <p className="mt-2 text-sm">
            <span className="font-semibold">Reflect: </span>
            {r.principle.reflect}
          </p>
        </section>
        <section>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted">Your next three actions</h3>
          <ol className="mt-1 list-decimal space-y-1.5 pl-5">
            {r.actions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ol>
        </section>
        {r.support && <p className="rounded-lg border-l-4 border-warn bg-warn-soft px-3 py-2 text-sm text-warn">{r.support}</p>}
        <p className="text-xs text-muted">{REPORT_DISCLAIMER}</p>
      </div>
    </Card>
  );
}

const CONSENT_REPORT = 'Email me this personalized report.';
const CONSENT_MARKETING =
  'Also send me occasional TRUFiT Performance Wellness emails — seasonal reflections, insights and relevant programs. I can unsubscribe at any time.';

export function EmailReportForm({ report, source, campaign }: { report: Report; source: string; campaign?: string }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [consentReport, setConsentReport] = useState(false);
  const [consentMarketing, setConsentMarketing] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'unavailable'>('idle');
  const [error, setError] = useState('');

  if (state === 'sent')
    return (
      <p role="status" className="rounded-xl bg-accent-soft p-4 text-sm text-accent">
        Thank you — your report is on its way to <strong>{email}</strong>. You can also download it now.
      </p>
    );

  return (
    <form
      noValidate
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Please enter a valid email address.');
        if (!consentReport) return setError('Please tick the box to confirm you want the report emailed to you.');
        setError('');
        setState('sending');
        try {
          await api.requestReport({
            email: email.trim(),
            firstName: name.trim() || undefined,
            consentReport,
            consentMarketing,
            consentText: consentMarketing ? `${CONSENT_REPORT} ${CONSENT_MARKETING}` : CONSENT_REPORT,
            source,
            campaign,
            report: { ...report, concern: report.subtitle, principle: report.principle.name, nextStep: report.nextStep.body },
          });
          setState('sent');
        } catch (err) {
          const e2 = err as Error & { code?: string };
          if (e2.code === 'lead_not_configured') setState('unavailable');
          else setState('idle');
          setError(e2.message);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="First name" hint="Optional">
          {(id) => <TextInput id={id} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} />}
        </Field>
        <Field label="Email">{(id) => <TextInput id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      </div>
      <Checkbox label={CONSENT_REPORT} checked={consentReport} onChange={setConsentReport} />
      <Checkbox label="Send me occasional TRUFiT emails" hint={CONSENT_MARKETING.replace('Also send me occasional TRUFiT Performance Wellness emails — ', 'Seasonal reflections, insights and relevant programs — ')} checked={consentMarketing} onChange={setConsentMarketing} />
      {error && (
        <p role="alert" className={`text-sm ${state === 'unavailable' ? 'text-warn' : 'text-danger'}`}>
          {error}
        </p>
      )}
      <Button type="submit" icon={Mail} disabled={state === 'sending'}>
        {state === 'sending' ? 'Sending…' : 'Email my report'}
      </Button>
      <p className="text-xs text-muted">We use your email only for what you tick above. We never sell it.</p>
    </form>
  );
}
