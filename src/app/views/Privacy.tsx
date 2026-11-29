import React from 'react';
import { PageHeader, Card } from '../ui';
import { SUPPORT_EMAIL, PRICE_LABEL } from '../config';

export function PrivacyContent() {
  return (
    <div className="space-y-5 text-[15px] leading-relaxed">
      <section>
        <h2 className="font-serif text-xl font-semibold">What LawAid AI is — and isn't</h2>
        <p className="mt-2 text-muted">
          LawAid AI is a digital organization and Performance Wellness tool for people navigating divorce and other legal and life transitions, powered by TRUFiT Performance
          Wellness. It is <strong className="text-ink">not a law firm or legal representative</strong>, does not give legal advice, and using it does not create a lawyer–client
          relationship. It is not a subscription AI chatbot: its guidance is authored and runs on your device. It is also <strong className="text-ink">not a medical provider</strong>, and not therapy, counseling or medical care.
          The educational content is general information. Always rely on your lawyer, the court, or a licensed professional for advice about your situation.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold">Your information stays on your device</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
          <li>Everything you enter — case details, notes, documents, check-ins — is stored only in this browser on this device. We do not have a copy and cannot see it.</li>
          <li>Because of that, clearing your browser data or losing your device erases your information. Use Settings → Download backup regularly.</li>
          <li>There are no advertising or tracking scripts in LawAid AI.</li>
          <li>The free Pressure Check runs in your browser. Your answers are only sent if you ask us to email your report — then we send your email, the report and the consent choices you ticked to our email provider to deliver it.</li>
        </ul>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold">Payment</h2>
        <ul className="mt-2 list-disc space-y-1.5 pl-5 text-muted">
          <li>LawAid AI costs {PRICE_LABEL} once. There is no subscription, no trial and no recurring charge.</li>
          <li>After purchase you may choose to add TRUFiT Mind Mastery, with your LawAid AI purchase credited toward the program price. It is optional and is only charged if you choose Add &amp; Enroll.</li>
          <li>Payments are processed by Stripe. We never see or store your card details. Stripe shares your email address and the payment status with us so we can confirm your purchase.</li>
          <li>After you pay you receive an access code. Together with the email you used at checkout, it lets you open LawAid AI on another device.</li>
          <li>{SUPPORT_EMAIL ? <>Questions about your purchase or a refund: <a className="font-medium text-accent underline" href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a>.</> : 'Questions about your purchase: contact the support address on your receipt.'}</li>
        </ul>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold">Links to other services</h2>
        <p className="mt-2 text-muted">
          LawAid AI links to optional TRUFiT programs (Mind Warriors Tribe and TRUFiT Mind Mastery) and to video pages hosted by Vimeo. Those are separate services with their own
          terms; nothing from your LawAid AI workspace is shared with them.
        </p>
      </section>
      <section>
        <h2 className="font-serif text-xl font-semibold">If you are in crisis</h2>
        <p className="mt-2 text-muted">
          Call or text 988 (Suicide & Crisis Lifeline, US). If you are in danger, call 911. National Domestic Violence Hotline: 1-800-799-7233.
        </p>
      </section>
    </div>
  );
}

export default function Privacy() {
  return (
    <div>
      <PageHeader title="Privacy & terms" subtitle="Plain-language answers about your information, your purchase, and what LawAid AI does." />
      <Card className="p-6">
        <PrivacyContent />
      </Card>
    </div>
  );
}
