import React, { useState } from 'react';
import { ArrowRight, Check, ExternalLink, Loader2, Lock } from 'lucide-react';
import { api, useAccess } from '../access';
import { Button, Card } from '../ui';
import { mindMasteryWithCredit, money } from '../products';
import { MIND_MASTERY_ACCESS_URL, SUPPORT_EMAIL } from '../config';

// Benefits wording follows the founder's Mind Mastery descriptions (Notion "TRUFiT | Performance Wellness",
// "TRUFiT Mind Mastery — Register · Recognize · Reflect"). No outcome claims, no inflated value figures.
const BENEFITS = [
  'A simple daily routine you can keep during a hard season: learn and commit in the morning, notice during the day, reflect in the evening.',
  '30 days of guided lessons and practices from Adrian TRUFiT.',
  'Builds on the Under Pressure principles you have started in LawAid AI.',
  'Helps you build awareness, take intentional action, and understand your own patterns over time.',
];

export function MindMasteryOffer({ onContinue, compact }: { onContinue?: () => void; compact?: boolean }) {
  const { pass, owns } = useAccess();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (!pass || owns('mind-mastery')) return null;
  const { price, credit, total } = mindMasteryWithCredit(pass.amount ?? 4999);

  const enroll = async () => {
    setBusy(true);
    setError('');
    try {
      const { url } = await api.startCheckout({ product: 'mind-mastery', token: pass.token });
      window.location.assign(url);
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <Card className={compact ? 'p-5' : 'p-6'} data-testid="mind-mastery-offer">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Recommended next step</p>
      <h2 className="mt-1 font-serif text-2xl font-semibold">TRUFiT Mind Mastery</h2>
      <p className="text-sm font-medium text-muted">30-Day Transformational Program</p>
      <p className="mt-3 text-[15px]">The foundational TRUFiT program for staying steady through this transition — and building habits that last beyond it.</p>
      <ul className="mt-3 space-y-1.5 text-sm">
        {BENEFITS.map((b) => (
          <li key={b} className="flex gap-2">
            <Check size={16} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <span>{b}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-5 rounded-xl border border-line bg-paper p-4 text-sm" aria-label="Mind Mastery price">
        <div className="flex justify-between">
          <dt>Program price</dt>
          <dd>{money(price)}</dd>
        </div>
        <div className="mt-1 flex justify-between text-accent">
          <dt>Purchase credit</dt>
          <dd>−{money(credit)}</dd>
        </div>
        <div className="mt-2 flex justify-between border-t border-line pt-2 text-base font-semibold">
          <dt>Total to add</dt>
          <dd data-testid="mm-total">{money(total)}</dd>
        </div>
      </dl>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <Button variant="primary" className="py-3" onClick={enroll} disabled={busy}>
          {busy ? <Loader2 size={17} className="animate-spin" aria-hidden /> : <Lock size={16} aria-hidden />}
          {busy ? 'Opening secure checkout…' : 'Add & Enroll'}
        </Button>
        {onContinue && (
          <Button className="py-3" onClick={onContinue}>
            Continue to LawAid AI <ArrowRight size={17} aria-hidden />
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
      <p className="mt-3 text-xs text-muted">
        Optional. One-time payment by secure Stripe checkout — nothing is charged unless you choose Add &amp; Enroll. Your LawAid AI purchase is already complete.
      </p>
    </Card>
  );
}

export function EnrollmentSuccess() {
  const { justEnrolled, dismissEnrolled, pass } = useAccess();
  if (!justEnrolled) return null;
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white">
          <Check size={26} aria-hidden />
        </div>
        <h1 className="mt-4 text-center font-serif text-3xl font-semibold">You're enrolled in TRUFiT Mind Mastery.</h1>
        <p className="mt-2 text-center text-muted">Your payment is confirmed{pass?.email ? ` for ${pass.email}` : ''}. Your LawAid AI purchase was credited.</p>
        <div className="mt-6 rounded-xl border border-line bg-paper p-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your enrollment code</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-widest" data-testid="enrollment-code">
            {justEnrolled.code}
          </p>
          <p className="mt-2 text-sm text-muted">Keep this code — it's also on your Stripe receipt.</p>
        </div>
        {MIND_MASTERY_ACCESS_URL ? (
          <a
            href={MIND_MASTERY_ACCESS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-ink px-4 py-3 text-base font-medium text-white hover:bg-ink-soft"
          >
            Start Day 1 of Mind Mastery <ExternalLink size={17} aria-hidden />
          </a>
        ) : (
          <p className="mt-6 rounded-xl bg-warn-soft p-4 text-sm text-warn">
            Program access instructions will be sent to your email{SUPPORT_EMAIL ? <> — questions: <a className="underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></> : ''}.
          </p>
        )}
        <Button className="mt-3 w-full py-3 text-base" onClick={dismissEnrolled}>
          Continue to LawAid AI <ArrowRight size={18} aria-hidden />
        </Button>
      </Card>
    </div>
  );
}
