import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { Card } from '../ui';
import { CAMPAIGNS, CONCERNS, Concern, PressureAnswers, buildPressureInsight, questionsFor } from './pressureCheck';
import { EmailReportForm, ReportActions, ReportView } from '../reports/ReportView';
import type { Report } from '../reports/report';

export function campaignFromUrl(): string {
  const c = new URLSearchParams(window.location.search).get('campaign') || '';
  return CAMPAIGNS[c] ? c : 'default';
}

const choice = (selected: boolean) =>
  `w-full rounded-xl border px-4 py-3 text-left text-[15px] font-medium transition-colors ${selected ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:border-ink/40'}`;

/** Step-by-step questions. Calls onResult with the insight report when done. */
export function PressureCheckCard({ onResult }: { onResult: (r: Report) => void }) {
  const campaign = campaignFromUrl();
  const c = CAMPAIGNS[campaign];
  const [concern, setConcern] = useState<Concern | null>(null);
  const [answers, setAnswers] = useState<Partial<PressureAnswers>>({});
  const [step, setStep] = useState(0); // 0 = concern, 1..3 = questions
  const qs = concern ? questionsFor(concern) : [];
  const total = 4;
  const headRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (step > 0) headRef.current?.focus();
  }, [step]);

  return (
    <Card className="p-5 sm:p-6" data-testid="pressure-check">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-accent">{c.name === 'Pressure Check' ? 'Free 1-minute Pressure Check' : c.name}</p>
        <span className="text-xs text-muted" aria-live="polite">
          {step + 1} of {total}
        </span>
      </div>
      <div className="mt-2 flex gap-1" aria-hidden>
        {Array.from({ length: total }).map((_, i) => (
          <div key={i} className={`h-1 flex-1 rounded-full ${i <= step ? 'bg-accent' : 'bg-line'}`} />
        ))}
      </div>

      {step === 0 ? (
        <>
          <h2 ref={headRef} tabIndex={-1} className="mt-4 font-serif text-2xl font-semibold leading-snug focus:outline-none">
            {c.headline}
          </h2>
          <p className="mt-1 text-sm text-muted">{c.sub}</p>
          <div role="radiogroup" aria-label="What is weighing on you most" className="mt-4 grid gap-2">
            {CONCERNS.map((o) => (
              <button
                key={o.value}
                role="radio"
                aria-checked={concern === o.value}
                className={choice(concern === o.value)}
                onClick={() => {
                  setConcern(o.value);
                  setAnswers({ concern: o.value });
                  setStep(1);
                }}
              >
                {o.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        (() => {
          const q = qs[step - 1];
          return (
            <>
              <h2 ref={headRef} tabIndex={-1} className="mt-4 font-serif text-2xl font-semibold leading-snug focus:outline-none">
                {q.prompt}
              </h2>
              <div role="radiogroup" aria-label={q.prompt} className="mt-4 grid gap-2">
                {q.options.map((o) => (
                  <button
                    key={o.value}
                    role="radio"
                    aria-checked={answers[q.id] === o.value}
                    className={choice(answers[q.id] === o.value)}
                    onClick={() => {
                      const next = { ...answers, [q.id]: o.value };
                      setAnswers(next);
                      if (step < 3) setStep(step + 1);
                      else onResult(buildPressureInsight(next as PressureAnswers, campaign));
                    }}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
              <button className="tap mt-3 inline-flex items-center gap-1 text-sm text-muted hover:text-ink" onClick={() => setStep(step - 1)}>
                <ArrowLeft size={15} aria-hidden /> Back
              </button>
            </>
          );
        })()
      )}
      <p className="mt-4 text-xs text-muted">Your answers stay in your browser unless you choose to email your report.</p>
    </Card>
  );
}

export function PressureCheckResult({ report, buy, onRestart }: { report: Report; buy: React.ReactNode; onRestart: () => void }) {
  return (
    <section aria-labelledby="your-insight" className="grid gap-6 py-6 md:grid-cols-[1.35fr_1fr] [&>*]:min-w-0">
      <div>
        <h2 id="your-insight" tabIndex={-1} className="mb-3 font-serif text-3xl font-semibold focus:outline-none">
          Your insight is ready
        </h2>
        <ReportView report={report} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ReportActions report={report} />
          <button className="tap inline-flex items-center gap-1 text-sm text-muted hover:text-ink" onClick={onRestart}>
            <RotateCcw size={15} aria-hidden /> Start over
          </button>
        </div>
      </div>
      <div className="space-y-4">
        <Card className="p-5">
          <p className="font-serif text-xl font-semibold">{report.nextStep.title}</p>
          <p className="mt-1 text-sm text-muted">{report.nextStep.body}</p>
          <div className="mt-4">{buy}</div>
        </Card>
        <Card className="p-5">
          <p className="font-semibold">Not ready yet? Get this report by email.</p>
          <p className="mb-3 mt-1 text-sm text-muted">A copy of your personalized Performance Wellness report, to read when you're ready.</p>
          <EmailReportForm report={report} source="lawaid-pressure-check" campaign={report.campaign} />
        </Card>
      </div>
    </section>
  );
}
