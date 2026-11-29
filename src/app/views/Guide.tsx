import React, { useState } from 'react';
import { Check, ChevronDown, Plus, Search } from 'lucide-react';
import { useStore, useToast } from '../store';
import { forCase } from '../logic';
import { Button, Card, PageHeader, SectionTitle, Segmented } from '../ui';
import { STAGES } from '../labels';
import { DIVORCE_TOPICS } from '../wellness/divorceGuide';
import { PRINCIPLES } from '../wellness/principles';

export const GLOSSARY: { term: string; meaning: string }[] = [
  { term: 'Affidavit', meaning: 'A written statement you swear is true, usually signed in front of a notary or court official. It can be used as evidence.' },
  { term: 'Appeal', meaning: 'Asking a higher court to review a decision because you believe the law was applied incorrectly. Strict deadlines apply.' },
  { term: 'Arraignment', meaning: 'In criminal cases, the first court appearance where charges are read and the defendant enters a plea.' },
  { term: 'Continuance', meaning: 'Moving a hearing or trial to a later date. Usually must be requested from and approved by the judge.' },
  { term: 'Counsel', meaning: 'Another word for a lawyer. "Opposing counsel" is the other side’s lawyer.' },
  { term: 'Default', meaning: 'When a party does not respond or appear by the deadline, the court may decide against them without hearing their side.' },
  { term: 'Defendant / Respondent', meaning: 'The person or organization being sued or responding to a case.' },
  { term: 'Deposition', meaning: 'Sworn testimony given outside of court, in front of a court reporter, as part of discovery.' },
  { term: 'Discovery', meaning: 'The stage where each side must share relevant information and documents with the other.' },
  { term: 'Docket', meaning: 'The court’s official list of filings and events in a case. You can often look it up by case number.' },
  { term: 'Evidence', meaning: 'Documents, objects, photos, messages, or testimony used to prove facts in a case.' },
  { term: 'Exhibit', meaning: 'A document or object formally presented as evidence, usually numbered or lettered.' },
  { term: 'Filing', meaning: 'Formally submitting a document to the court so it becomes part of the case record.' },
  { term: 'Hearing', meaning: 'A court session on a specific issue, often shorter and narrower than a trial.' },
  { term: 'Interrogatories', meaning: 'Written questions one side sends the other during discovery, which must be answered under oath.' },
  { term: 'Judgment', meaning: 'The court’s final decision in a case.' },
  { term: 'Jurisdiction', meaning: 'A court’s authority to hear a particular type of case or cases from a particular place.' },
  { term: 'Mediation', meaning: 'A meeting with a neutral person (the mediator) who helps both sides try to reach an agreement. The mediator does not decide the case.' },
  { term: 'Motion', meaning: 'A formal request asking the judge to make a decision or order on a specific issue.' },
  { term: 'Order', meaning: 'A written direction from the judge that the parties must follow.' },
  { term: 'Petition / Complaint', meaning: 'The document that starts a case and explains what the person filing it is asking for.' },
  { term: 'Plaintiff / Petitioner', meaning: 'The person or organization who starts the case.' },
  { term: 'Pro se', meaning: 'Representing yourself in court without a lawyer. Also called "self-represented".' },
  { term: 'Retainer', meaning: 'An upfront payment to a lawyer. Fees are usually taken from it as work is done; ask how unused funds are handled.' },
  { term: 'Service', meaning: 'Formally delivering court papers to the other party so they officially know about the case or filing.' },
  { term: 'Settlement', meaning: 'An agreement between the parties that resolves some or all of the case without the judge deciding it.' },
  { term: 'Statute of limitations', meaning: 'The legal time limit for starting a case. Once it passes, the claim may be barred.' },
  { term: 'Stipulation', meaning: 'Something both sides agree to in writing, often filed with the court.' },
  { term: 'Subpoena', meaning: 'A court order requiring someone to appear or to produce documents.' },
  { term: 'Testimony', meaning: 'What a witness says under oath, in court or at a deposition.' },
  { term: 'Trial', meaning: 'The formal hearing where the judge or jury hears the full case and evidence and makes a decision.' },
];

const FIRST_MEETING_QUESTIONS = [
  'What are the possible outcomes of my case, and what is most likely?',
  'What are the next steps, and roughly how long will each take?',
  'What do you need from me, and by when?',
  'How do you bill (hourly rate, retainer, flat fee), and what will this likely cost overall?',
  'What is the best way to contact you, and how quickly should I expect a reply?',
  'Will anyone else in your office work on my case?',
  'Is there anything I should avoid doing or saying while the case is going on (including on social media)?',
  'How will you keep me updated on what is happening?',
];

const TIPS = [
  { t: 'Bundle your questions', d: 'Instead of calling every time something comes up, collect questions and send them together. It saves money and your lawyer can answer more thoroughly.' },
  { t: 'Put important things in writing', d: 'After a call, a short email confirming what was agreed (“Just to confirm, you’ll file the response by the 15th”) avoids misunderstandings.' },
  { t: 'Ask what to expect', d: 'It’s fair to ask how long things should take and when you’ll hear back. Then you’ll know when it’s reasonable to follow up.' },
  { t: 'Be completely honest', d: 'What you tell your lawyer is generally confidential. Surprises hurt your case far more than bad facts your lawyer knows about early.' },
  { t: 'Review every bill', d: 'Compare bills against your conversation log. Asking politely about an entry you don’t understand is normal and expected.' },
  { t: 'Decisions are yours', d: 'Your lawyer advises; you decide on major things like whether to settle. If you don’t understand your options, ask again until you do.' },
];

export default function Guide() {
  const { data, activeCase, add } = useStore();
  const toast = useToast();
  const [tab, setTab] = useState<'divorce' | 'stages' | 'terms' | 'lawyer'>('divorce');
  const [q, setQ] = useState('');
  const existing = new Set(forCase(data, 'questions', activeCase?.id ?? null).map((x) => x.text));
  const ql = q.trim().toLowerCase();
  const terms = GLOSSARY.filter((g) => !ql || g.term.toLowerCase().includes(ql) || g.meaning.toLowerCase().includes(ql));
  const stageIdx = STAGES.findIndex((s) => s.id === activeCase?.stage);

  return (
    <div>
      <PageHeader title="Learn" subtitle="Plain-language guides for divorce, separation and legal challenges. General information — not legal advice for your situation." />
      <div className="mb-6">
        <Segmented<'divorce' | 'stages' | 'terms' | 'lawyer'>
          label="Guide sections"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'divorce', label: 'Divorce & separation' },
            { value: 'stages', label: 'How a case works' },
            { value: 'terms', label: 'Legal terms' },
            { value: 'lawyer', label: 'Working with a lawyer' },
          ]}
        />
      </div>

      {tab === 'divorce' && (
        <div className="space-y-3">
          <p className="text-sm text-muted">Practical guidance for divorce, separation and other family transitions. General information — your lawyer can tell you how it applies where you live.</p>
          {DIVORCE_TOPICS.map((t) => {
            const pr = t.principle ? PRINCIPLES.find((p) => p.id === t.principle) : undefined;
            return (
              <details key={t.id} className="group rounded-2xl border border-line bg-white">
                <summary className="cursor-pointer list-none p-5 marker:hidden">
                  <span className="flex items-start justify-between gap-3">
                    <span>
                      <span className="block font-semibold">{t.title}</span>
                      <span className="mt-0.5 block text-sm text-muted">{t.summary}</span>
                    </span>
                    <ChevronDown size={18} className="mt-1 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden />
                  </span>
                </summary>
                <div className="border-t border-line px-5 pb-5 pt-4">
                  <ul className="list-disc space-y-1.5 pl-5 text-sm">
                    {t.points.map((x) => (
                      <li key={x}>{x}</li>
                    ))}
                  </ul>
                  <p className="mt-4 text-sm font-semibold">Questions to ask your lawyer</p>
                  <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
                    {t.ask.map((text) => {
                      const added = existing.has(text);
                      return (
                        <li key={text} className="flex items-center gap-3 px-3 py-2">
                          <span className="flex-1 text-sm">{text}</span>
                          <Button
                            size="sm"
                            icon={added ? Check : Plus}
                            disabled={added || !activeCase}
                            aria-label={added ? `Added: ${text}` : `Add question: ${text}`}
                            onClick={() => {
                              add('questions', { text, answered: false, answer: '' });
                              toast({ tone: 'success', message: 'Added to your questions' });
                            }}
                          >
                            {added ? 'Added' : 'Add'}
                          </Button>
                        </li>
                      );
                    })}
                  </ul>
                  {pr && (
                    <p className="mt-4 text-sm">
                      <span className="text-muted">Helpful principle: </span>
                      <a className="font-medium text-accent underline" href={`#/steady?principle=${pr.id}`}>
                        {pr.name}
                      </a>
                    </p>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}

      {tab === 'stages' && (
        <Card className="p-5">
          <p className="mb-4 text-sm text-muted">Most civil and family cases move through these stages, though not every case goes through all of them and many settle before trial.</p>
          <ol className="space-y-4">
            {STAGES.map((s, i) => (
              <li key={s.id} className="flex gap-4">
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    i === stageIdx ? 'bg-ink text-white' : i < stageIdx ? 'bg-accent text-white' : 'bg-paper text-muted'
                  }`}
                >
                  {i < stageIdx ? <Check size={15} aria-hidden /> : i + 1}
                </span>
                <div>
                  <p className="font-medium">
                    {s.label} {i === stageIdx && <span className="ml-1 text-xs font-semibold uppercase tracking-wide text-accent">You are here</span>}
                  </p>
                  <p className="text-sm text-muted">{s.help}</p>
                </div>
              </li>
            ))}
          </ol>
        </Card>
      )}

      {tab === 'terms' && (
        <>
          <label className="relative mb-4 block">
            <span className="sr-only">Search legal terms</span>
            <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Look up a word, e.g. “motion”"
              className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-base focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
            />
          </label>
          <Card className="divide-y divide-line">
            {terms.length === 0 ? (
              <p className="p-5 text-sm text-muted">No match. Add it as a question for your lawyer — they can explain what it means in your case.</p>
            ) : (
              terms.map((g) => (
                <div key={g.term} className="p-4">
                  <p className="font-medium">{g.term}</p>
                  <p className="mt-0.5 text-sm text-muted">{g.meaning}</p>
                </div>
              ))
            )}
          </Card>
        </>
      )}

      {tab === 'lawyer' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 [&>*]:min-w-0">
          <section>
            <SectionTitle>Tips for a good working relationship</SectionTitle>
            <Card className="divide-y divide-line">
              {TIPS.map((t) => (
                <div key={t.t} className="p-4">
                  <p className="font-medium">{t.t}</p>
                  <p className="mt-0.5 text-sm text-muted">{t.d}</p>
                </div>
              ))}
            </Card>
          </section>
          <section>
            <SectionTitle>Good questions to ask your lawyer</SectionTitle>
            <Card className="divide-y divide-line">
              {FIRST_MEETING_QUESTIONS.map((text) => {
                const added = existing.has(text);
                return (
                  <div key={text} className="flex items-start gap-3 p-4">
                    <p className="flex-1 text-sm">{text}</p>
                    <Button
                      size="sm"
                      icon={added ? Check : Plus}
                      disabled={added || !activeCase}
                      onClick={() => {
                        add('questions', { text, answered: false, answer: '' });
                        toast({ tone: 'success', message: 'Added to your questions' });
                      }}
                    >
                      {added ? 'Added' : 'Add'}
                    </Button>
                  </div>
                );
              })}
            </Card>
          </section>
        </div>
      )}
    </div>
  );
}
