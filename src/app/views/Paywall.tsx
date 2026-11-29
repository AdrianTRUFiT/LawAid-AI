import React, { useRef, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  Copy,
  HeartPulse,
  Loader2,
  Lock,
  Mail,
  MessageSquareText,
  Scale,
  ShieldCheck,
} from 'lucide-react';
import { api, cancelledCheckout, cleanUrl, useAccess } from '../access';
import { Button, Card, Field, Modal, TextInput } from '../ui';
import { PRICE_LABEL, SUPPORT_EMAIL } from '../config';
import { PRINCIPLES } from '../wellness/principles';
import { PrivacyContent } from './Privacy';
import { copyText } from '../utils';
import { MindMasteryOffer } from '../components/MindMasteryOffer';
import { PressureCheckCard, PressureCheckResult } from '../acquisition/PressureCheck';
import type { Report } from '../reports/report';

function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-ink text-white">
        <Scale size={19} aria-hidden />
      </span>
      <span className="font-serif text-2xl font-semibold">LawAid AI</span>
    </span>
  );
}

function BuyButton({ label = `Get LawAid AI — ${PRICE_LABEL}` }: { label?: string }) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [owned, setOwned] = useState(false);
  const [restoring, setRestoring] = useState(false);

  const start = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Please enter the email address for your receipt.');
      return;
    }
    setBusy(true);
    setError('');
    setOwned(false);
    try {
      const { url } = await api.startCheckout({ email: email.trim() });
      window.location.assign(url);
    } catch (e) {
      const err = e as Error & { code?: string };
      if (err.code === 'already_purchased') setOwned(true);
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div>
      <Button variant="primary" className="w-full px-6 py-3.5 text-base sm:w-auto" onClick={() => setOpen(true)}>
        <Lock size={17} aria-hidden />
        {label}
      </Button>
      {open && (
        <Modal title={restoring ? 'Restore your purchase' : 'Get LawAid AI'} onClose={() => (setOpen(false), setRestoring(false))}>
          {restoring ? (
            <RestoreForm initialEmail={email} onDone={() => setOpen(false)} />
          ) : (
            <form
              noValidate
              className="space-y-4"
              onSubmit={(e) => {
                e.preventDefault();
                start();
              }}
            >
              <p className="text-sm text-muted">
                {PRICE_LABEL} one-time — yours to keep, no subscription. Enter the email for your receipt; you'll pay securely with Stripe on the next screen.
              </p>
              <Field label="Email for your receipt">
                {(id) => <TextInput id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
              </Field>
              {error && (
                <p role="alert" className={`text-sm ${owned ? 'text-ink' : 'text-danger'}`}>
                  {error}
                </p>
              )}
              {owned ? (
                <Button variant="primary" className="w-full" onClick={() => setRestoring(true)}>
                  Restore my purchase
                </Button>
              ) : (
                <Button variant="primary" type="submit" className="w-full py-3" disabled={busy}>
                  {busy ? <Loader2 size={18} className="animate-spin" aria-hidden /> : <Lock size={17} aria-hidden />}
                  {busy ? 'Opening secure checkout…' : `Continue to secure checkout — ${PRICE_LABEL}`}
                </Button>
              )}
              <p className="text-center text-xs text-muted">Secure checkout by Stripe. We never see your card details.</p>
            </form>
          )}
        </Modal>
      )}
    </div>
  );
}

export function RestoreForm({ onDone, initialEmail = '' }: { onDone?: () => void; initialEmail?: string }) {
  const { grant, addOwned } = useAccess();
  const [email, setEmail] = useState(initialEmail);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!/^\S+@\S+\.\S+$/.test(email.trim()) || code.replace(/[^a-z0-9]/gi, '').length !== 12) {
          setError('Enter the email you used at checkout and your 12-character access code.');
          return;
        }
        setBusy(true);
        setError('');
        try {
          const r = await api.restore(email.trim(), code);
          grant({ token: r.token, code: r.code, email: r.email, amount: r.amount });
          addOwned(r.products ?? []);
          cleanUrl();
          onDone?.();
        } catch (err) {
          setError((err as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm text-muted">Bought LawAid AI before, or opening it on a new device? Enter the email you used at checkout and the access code from your purchase confirmation or receipt.</p>
      <Field label="Email used at checkout">{(id) => <TextInput id={id} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}</Field>
      <Field label="Access code" hint="Looks like ABCD-EFGH-JKLM">
        {(id) => <TextInput id={id} autoCapitalize="characters" autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />}
      </Field>
      {error && (
        <p role="alert" className="text-sm text-danger">
          {error}
        </p>
      )}
      <Button variant="primary" type="submit" disabled={busy} className="w-full">
        {busy ? 'Checking…' : 'Restore access'}
      </Button>
      {SUPPORT_EMAIL && (
        <p className="text-center text-xs text-muted">
          Lost your code? Email <a className="underline" href={`mailto:${SUPPORT_EMAIL}?subject=LawAid%20AI%20access%20code`}>{SUPPORT_EMAIL}</a> from the address you used at checkout.
        </p>
      )}
    </form>
  );
}

export default function Paywall() {
  const [restoreOpen, setRestoreOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const cancelled = cancelledCheckout();
  const [insight, setInsight] = useState<Report | null>(null);
  const resultRef = useRef<HTMLDivElement>(null);
  const showInsight = (r: Report) => {
    setInsight(r);
    setTimeout(() => {
      resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      (resultRef.current?.querySelector('#your-insight') as HTMLElement | null)?.focus({ preventScroll: true });
    }, 50);
  };

  const pillars = [
    {
      icon: HeartPulse,
      title: 'Stay steady under pressure',
      items: ['TRUFiT Performance Wellness: the 12 Under Pressure principles', 'Daily 30-second check-in', '90-second breathing reset', 'Sort what you can and can\'t control'],
    },
    {
      icon: CalendarDays,
      title: 'Stay organized',
      items: ['Court dates and deadlines, with phone reminders', 'To-dos and what you\'re waiting on', 'Documents, costs and a timeline of what happened', 'Everyone involved, in one place'],
    },
    {
      icon: MessageSquareText,
      title: 'Work well with your lawyer',
      items: ['Questions to ask — and the answers', 'Log calls and track what they promised', 'One-tap meeting agenda to email or print', 'A case summary for a new lawyer'],
    },
    {
      icon: BookOpen,
      title: 'Understand what\'s happening',
      items: ['Plain-language guides for divorce and separation', 'Co-parenting, money, housing and court-day guidance', 'Legal terms explained simply', 'How a case moves, step by step'],
    },
  ];

  const faqs = [
    { q: 'Is this a subscription or an AI chatbot?', a: `Neither. You pay ${PRICE_LABEL} once and keep it — no subscription, no trial, no recurring fees. Its guidance is authored by TRUFiT Performance Wellness and works on your device, without sending your case to an AI service.` },
    { q: 'Is this legal advice or therapy?', a: 'No. LawAid AI is not a law firm, legal representative or medical provider. It helps you stay organized, prepared and steady, and get more from your lawyer, the court and the professionals who support you.' },
    { q: 'Do I need a lawyer to use it?', a: 'No. It works whether you have a lawyer, are looking for one, or are representing yourself.' },
    { q: 'Who can see my information?', a: 'Only you. Everything stays on your device — we never receive your case details. You can download a backup at any time.' },
    { q: 'Can I use it on my phone and computer?', a: 'Yes. It works on phones, tablets and computers. Open it on another device with your email and access code. (Your information stays on each device; move it with a backup file.)' },
  ];

  return (
    <div className="min-h-screen bg-paper">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-6">
        <Logo />
        <button onClick={() => setRestoreOpen(true)} className="tap text-sm font-medium text-accent hover:underline">
          Restore purchase
        </button>
      </header>

      <main className="mx-auto max-w-5xl px-4 pb-16 sm:px-6">
        {cancelled && (
          <div role="status" className="mb-6 rounded-xl bg-warn-soft px-4 py-3 text-sm text-warn">
            Checkout was cancelled — you have not been charged. You can try again whenever you're ready.
          </div>
        )}

        <section className="grid items-start gap-8 py-6 md:grid-cols-[1.15fr_1fr] md:py-12 [&>*]:min-w-0">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-accent">For divorce, custody and other legal and life transitions</p>
            <h1 className="mt-3 font-serif text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Get through your legal case with a clear head and an organized plan.</h1>
            <p className="mt-4 max-w-xl text-lg text-muted">
              LawAid AI brings practical organization, personal accountability and Performance Wellness together in one private place — so you can stay steady, focus on what you
              can control, and keep moving forward.
            </p>
            <div className="mt-7">
              <BuyButton />
              <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                <span className="inline-flex items-center gap-1">
                  <Check size={15} className="text-accent" aria-hidden /> One-time purchase — yours to keep
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check size={15} className="text-accent" aria-hidden /> No subscription or recurring fees
                </span>
                <span className="inline-flex items-center gap-1">
                  <Check size={15} className="text-accent" aria-hidden /> Instant access
                </span>
              </p>
              <p className="mt-4 text-sm font-medium text-ink-soft">Powered by TRUFiT Performance Wellness</p>
            </div>
          </div>
          {!insight && <PressureCheckCard onResult={showInsight} />}
        </section>

        {insight && (
          <div ref={resultRef}>
            <PressureCheckResult report={insight} buy={<BuyButton />} onRestart={() => setInsight(null)} />
          </div>
        )}

        <section aria-labelledby="whats-inside" className="py-8">
          <h2 id="whats-inside" className="font-serif text-3xl font-semibold">
            What's inside
          </h2>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
            {pillars.map((p) => (
              <Card key={p.title} className="p-5">
                <p.icon size={22} className="text-accent" aria-hidden />
                <h3 className="mt-2 font-semibold">{p.title}</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-muted">
                  {p.items.map((i) => (
                    <li key={i} className="flex gap-2">
                      <Check size={15} className="mt-0.5 shrink-0 text-accent" aria-hidden />
                      {i}
                    </li>
                  ))}
                </ul>
              </Card>
            ))}
          </div>
        </section>

        <section aria-labelledby="principles" className="py-8">
          <Card className="p-6">
            <h2 id="principles" className="font-serif text-2xl font-semibold">
              The 12 Under Pressure principles
            </h2>
            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-3 lg:grid-cols-4">
              {PRINCIPLES.map((p) => (
                <li key={p.id} className="flex items-center gap-2">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-accent-soft text-[11px] font-semibold text-accent">{p.number}</span>
                  {p.name.replace(' Under Pressure', '')}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">From TRUFiT Performance Wellness by Adrian TRUFiT — practical habits for performing when it matters most.</p>
          </Card>
        </section>

        <section className="grid gap-4 py-8 md:grid-cols-2">
          <Card className="flex gap-3 p-5">
            <ShieldCheck size={22} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <div>
              <h3 className="font-semibold">Private by design</h3>
              <p className="mt-1 text-sm text-muted">Your case information stays on your device. We never receive it, and there are no ads or trackers.</p>
            </div>
          </Card>
          <Card className="flex gap-3 p-5">
            <Scale size={22} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <div>
              <h3 className="font-semibold">Support, not a substitute</h3>
              <p className="mt-1 text-sm text-muted">LawAid AI is not legal advice or therapy. It helps you get more from your lawyer and the professionals who support you.</p>
            </div>
          </Card>
        </section>

        <section aria-labelledby="faq" className="py-8">
          <h2 id="faq" className="font-serif text-3xl font-semibold">
            Questions
          </h2>
          <div className="mt-4 divide-y divide-line rounded-2xl border border-line bg-white">
            {faqs.map((f) => (
              <details key={f.q} className="group p-5">
                <summary className="cursor-pointer list-none font-medium marker:hidden">
                  <span className="flex items-center justify-between gap-3">
                    {f.q}
                    <ArrowRight size={16} className="shrink-0 transition-transform group-open:rotate-90" aria-hidden />
                  </span>
                </summary>
                <p className="mt-2 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="py-8 text-center">
          <h2 className="font-serif text-3xl font-semibold">You don't have to carry all of this in your head.</h2>
          <p className="mx-auto mt-2 max-w-xl text-muted">Start today. It takes about two minutes to set up your case.</p>
          <div className="mt-6 flex justify-center">
            <BuyButton label={`Get started — ${PRICE_LABEL}`} />
          </div>
          <p className="mt-3 text-xs text-muted">Secure checkout by Stripe. We never see your card details.</p>
        </section>
      </main>

      <footer className="border-t border-line py-6 text-center text-sm text-muted">
        <button onClick={() => setPrivacyOpen(true)} className="tap mx-2 hover:underline">
          Privacy & terms
        </button>
        <button onClick={() => setRestoreOpen(true)} className="tap mx-2 hover:underline">
          Restore purchase
        </button>
        {SUPPORT_EMAIL && (
          <a href={`mailto:${SUPPORT_EMAIL}`} className="tap mx-2 hover:underline">
            Contact support
          </a>
        )}
        <p className="mt-3 px-4 text-xs">Powered by TRUFiT Performance Wellness. LawAid AI is not a law firm, legal representative or medical provider, and does not provide legal advice or mental-health treatment.</p>
      </footer>

      {restoreOpen && (
        <Modal title="Restore your purchase" onClose={() => setRestoreOpen(false)}>
          <RestoreForm onDone={() => setRestoreOpen(false)} />
        </Modal>
      )}
      {privacyOpen && (
        <Modal title="Privacy & terms" onClose={() => setPrivacyOpen(false)} wide>
          <PrivacyContent />
        </Modal>
      )}
    </div>
  );
}

export function Confirming() {
  const { confirmError, retryConfirm } = useAccess();
  const [restoreOpen, setRestoreOpen] = useState(false);
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4">
      <Card className="w-full max-w-md p-8 text-center">
        {!confirmError ? (
          <>
            <Loader2 size={32} className="mx-auto animate-spin text-accent" aria-hidden />
            <h1 className="mt-4 font-serif text-2xl font-semibold">Confirming your purchase…</h1>
            <p className="mt-2 text-muted">This only takes a moment.</p>
          </>
        ) : (
          <>
            <h1 className="font-serif text-2xl font-semibold">We couldn't confirm your purchase yet</h1>
            <p role="alert" className="mt-2 text-muted">
              {confirmError}
            </p>
            <p className="mt-2 text-sm text-muted">If you were charged, don't worry — your purchase is safe. Try again, or restore with the access code on your receipt.</p>
            <div className="mt-6 flex flex-col gap-2">
              <Button variant="primary" onClick={retryConfirm}>
                Try again
              </Button>
              <Button onClick={() => setRestoreOpen(true)}>Restore with access code</Button>
              {SUPPORT_EMAIL && (
                <a className="tap justify-center text-sm text-accent underline" href={`mailto:${SUPPORT_EMAIL}?subject=LawAid%20AI%20purchase`}>
                  Contact support
                </a>
              )}
            </div>
          </>
        )}
      </Card>
      {restoreOpen && (
        <Modal title="Restore your purchase" onClose={() => setRestoreOpen(false)}>
          <RestoreForm onDone={() => setRestoreOpen(false)} />
        </Modal>
      )}
    </div>
  );
}

export function PurchaseSuccess() {
  const { pass, dismissPurchased, owns } = useAccess();
  const [copied, setCopied] = useState(false);
  if (!pass) return null;
  const body = `My LawAid AI access code is ${pass.code}\nEmail used at checkout: ${pass.email}\n\nTo open LawAid AI on another device, choose "Restore purchase" and enter this email and code.`;
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <Card className="w-full max-w-lg p-6 sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-accent text-white">
          <Check size={26} aria-hidden />
        </div>
        <h1 className="mt-4 text-center font-serif text-3xl font-semibold">Thank you — you're in.</h1>
        <p className="mt-2 text-center text-muted">Your purchase is confirmed{pass.email ? ` for ${pass.email}` : ''}. LawAid AI is unlocked on this device.</p>
        <div className="mt-6 rounded-xl border border-line bg-paper p-4 text-center">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Your access code</p>
          <p className="mt-1 font-mono text-2xl font-semibold tracking-widest" data-testid="access-code">
            {pass.code}
          </p>
          <p className="mt-2 text-sm text-muted">Keep this code. With your email, it opens LawAid AI on another device. It's also on your Stripe receipt.</p>
          <div className="mt-3 flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              icon={copied ? Check : Copy}
              onClick={async () => {
                if (await copyText(pass.code)) setCopied(true);
              }}
            >
              {copied ? 'Copied' : 'Copy code'}
            </Button>
            <a
              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-1.5 text-sm font-medium hover:bg-paper"
              href={`mailto:${encodeURIComponent(pass.email)}?subject=${encodeURIComponent('My LawAid AI access code')}&body=${encodeURIComponent(body)}`}
            >
              <Mail size={15} aria-hidden /> Email it to myself
            </a>
          </div>
        </div>
        {owns('mind-mastery') ? (
          <Button variant="primary" className="mt-6 w-full py-3 text-base" onClick={dismissPurchased}>
            Continue <ArrowRight size={18} aria-hidden />
          </Button>
        ) : (
          <div className="mt-6">
            <MindMasteryOffer onContinue={dismissPurchased} compact />
          </div>
        )}
      </Card>
    </div>
  );
}
