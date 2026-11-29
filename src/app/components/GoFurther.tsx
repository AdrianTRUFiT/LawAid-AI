import React from 'react';
import { ExternalLink, PlayCircle, Users } from 'lucide-react';
import { Card } from '../ui';
import { LINKS } from '../config';

// Founder-approved positioning (Notion "TRUFiT | Performance Wellness", 13 Nov 2026):
//  - Mind Warriors Tribe: free community for connection, ongoing participation and continued development.
//  - TRUFiT Mind Mastery: separate, optional 30-day structured experience, $197 one-time, no free trial.
//  - Neither is required for the other; no outcome claims.

export default function GoFurther() {
  return (
    <section aria-labelledby="go-further">
      <h2 id="go-further" className="font-serif text-2xl font-semibold">
        Go further with TRUFiT
      </h2>
      <p className="mt-1 max-w-2xl text-sm text-muted">
        Optional next steps from Adrian TRUFiT's Performance Wellness work. Neither is required to use LawAid AI.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 [&>*]:min-w-0">
        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <Users size={20} className="text-accent" aria-hidden />
            <p className="font-semibold">Mind Warriors Tribe</p>
            <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs font-semibold text-accent">Free</span>
          </div>
          <p className="mt-2 flex-1 text-sm text-muted">
            A community for people who want connection and support while they keep developing — so you don't have to navigate pressure alone.
          </p>
          {LINKS.tribe ? (
            <a href={LINKS.tribe} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 self-start rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-soft">
              Join the Tribe for free <ExternalLink size={15} aria-hidden />
            </a>
          ) : (
            <p className="mt-4 text-sm font-medium text-muted">Joining opens soon.</p>
          )}
        </Card>
        <Card className="flex flex-col p-5">
          <div className="flex items-center gap-2">
            <PlayCircle size={20} className="text-accent" aria-hidden />
            <p className="font-semibold">TRUFiT Mind Mastery</p>
            <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink">30 days</span>
          </div>
          <p className="mt-2 flex-1 text-sm text-muted">
            A 30-day personal experience built around showing up, reflecting and moving forward with intention: a simple daily routine to learn and commit in the morning, notice
            during the day, and reflect in the evening. A separate, optional program — $197 one-time.
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {LINKS.mindMastery && (
              <a href={LINKS.mindMastery} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-4 py-2.5 text-sm font-medium text-white hover:bg-ink-soft">
                Learn about Mind Mastery <ExternalLink size={15} aria-hidden />
              </a>
            )}
            <a href={LINKS.mindMasteryVideo} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 rounded-lg border border-line px-4 py-2.5 text-sm font-medium hover:bg-paper">
              Watch the introduction <ExternalLink size={15} aria-hidden />
            </a>
          </div>
        </Card>
      </div>
      <p className="mt-3 text-sm">
        <a href={LINKS.founderMessage} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">
          A message from Adrian TRUFiT <ExternalLink size={13} aria-hidden />
        </a>
      </p>
    </section>
  );
}
