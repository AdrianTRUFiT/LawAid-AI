// TRUFiT Performance Wellness Report — one repeatable one-page format for every product
// (LawAid AI, Mind Mastery, STAI@School…). Sections: what you told us → awareness → perspective →
// principle practice → three actions → next step. Rendered in the app and as a standalone,
// printable HTML file (Save as PDF), so it can be downloaded or sent by email.

import type { AppData } from '../types';
import { homeSummary, wellnessSummary } from '../logic';
import { principleById, principleForToday, STRESS_LEVELS } from '../wellness/principles';
import { formatDate, todayISO } from '../utils';

export interface Report {
  kind: 'pressure-check' | 'member';
  title: string;
  subtitle: string;
  date: string;
  preparedFor?: string;
  campaign?: string;
  urgency?: 'low' | 'medium' | 'high';
  answers: { q: string; a: string }[];
  awareness: string;
  perspective: string;
  principle: { name: string; angle: string; practiceTitle: string; steps: string[]; reflect: string };
  actions: string[];
  support?: string;
  nextStep: { title: string; body: string };
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const REPORT_DISCLAIMER =
  'This report offers general Performance Wellness and organizational guidance based on your answers. It is not legal advice, medical care or mental-health treatment. LawAid AI is not a law firm.';

/** Standalone, print-ready HTML (one page). */
export function renderReportHTML(r: Report): string {
  const li = (xs: string[]) => xs.map((x) => `<li>${esc(x)}</li>`).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(r.title)} — LawAid AI</title>
<style>
  @page { size: letter; margin: 0.55in; }
  * { box-sizing: border-box; }
  body { margin: 0; font: 10.5pt/1.45 -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; color: #16213a; background: #fff; }
  .page { max-width: 7.4in; margin: 0 auto; padding: 24px; }
  header { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #16213a; padding-bottom: 10px; }
  .brand { font: 600 9pt/1.2 inherit; letter-spacing: .08em; text-transform: uppercase; color: #0f6b5c; }
  h1 { font: 600 20pt/1.15 Georgia, "Times New Roman", serif; margin: 4px 0 0; }
  .sub { color: #5f6675; margin-top: 2px; }
  .meta { text-align: right; color: #5f6675; font-size: 9pt; }
  h2 { font: 600 9pt/1.2 inherit; letter-spacing: .08em; text-transform: uppercase; color: #5f6675; margin: 16px 0 6px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; }
  .qa { font-size: 9.5pt; } .qa b { display: block; color: #5f6675; font-weight: 500; }
  .box { border: 1px solid #e4e0d6; border-radius: 10px; padding: 10px 12px; background: #f7f5f0; }
  .principle .name { font: 600 13pt Georgia, serif; } .principle .angle { font-style: italic; color: #2b3a5c; }
  ol, ul { margin: 4px 0 0 18px; padding: 0; } li { margin: 2px 0; }
  .actions li { margin: 4px 0; }
  .support { border-left: 3px solid #a15c07; padding: 6px 10px; background: #fdf1dc; color: #6a3d05; margin-top: 12px; }
  .next { border: 2px solid #16213a; border-radius: 10px; padding: 10px 12px; margin-top: 14px; }
  .next b { display: block; font: 600 12pt Georgia, serif; }
  footer { margin-top: 14px; font-size: 8pt; color: #5f6675; border-top: 1px solid #e4e0d6; padding-top: 8px; }
  @media print { .page { padding: 0; } }
</style></head><body><div class="page">
<header>
  <div><div class="brand">TRUFiT Performance Wellness · LawAid AI</div><h1>${esc(r.title)}</h1><div class="sub">${esc(r.subtitle)}</div></div>
  <div class="meta">${r.preparedFor ? `Prepared for ${esc(r.preparedFor)}<br>` : ''}${esc(formatDate(r.date))}${r.campaign ? `<br>${esc(r.campaign)}` : ''}</div>
</header>
<h2>What you told us</h2>
<div class="grid">${r.answers.map((x) => `<div class="qa"><b>${esc(x.q)}</b>${esc(x.a)}</div>`).join('')}</div>
<h2>Awareness</h2><p>${esc(r.awareness)}</p>
<h2>Perspective</h2><p>${esc(r.perspective)}</p>
<h2>Your Under Pressure principle</h2>
<div class="box principle"><div class="name">${esc(r.principle.name)}</div><div class="angle">“${esc(r.principle.angle)}”</div>
<p style="margin:6px 0 0"><b>Practice — ${esc(r.principle.practiceTitle)}</b></p><ol>${li(r.principle.steps)}</ol>
<p style="margin:6px 0 0"><b>Reflect:</b> ${esc(r.principle.reflect)}</p></div>
<h2>Your next three actions</h2><ol class="actions">${li(r.actions)}</ol>
${r.support ? `<div class="support">${esc(r.support)}</div>` : ''}
<div class="next"><b>${esc(r.nextStep.title)}</b>${esc(r.nextStep.body)}</div>
<footer>${esc(REPORT_DISCLAIMER)} Powered by TRUFiT Performance Wellness.</footer>
</div></body></html>`;
}

export function reportFileName(r: Report) {
  return `TRUFiT-Performance-Wellness-Report-${r.date}.html`;
}

/** Personal report for a LawAid AI customer, built from their own check-ins, practices and case data. */
export function buildMemberReport(data: AppData, caseId: string | null, today = todayISO()): Report {
  const w = wellnessSummary(data.wellness, today);
  const s = caseId ? homeSummary(data, caseId, today) : null;
  const p = principleForToday(today, w.todayCheckIn?.stress);
  const practiced = [...w.practicedIds].map((id) => principleById(id)?.name).filter(Boolean) as string[];
  const avg = w.avgStress !== null ? STRESS_LEVELS[Math.max(0, Math.round(w.avgStress) - 1)].label.toLowerCase() : null;

  const answers = [
    { q: 'Case', a: s?.case?.name ?? '—' },
    { q: 'Check-ins (last 14 days)', a: `${w.last14.filter((d) => d.checkIn).length} of 14${w.streak > 1 ? ` · ${w.streak}-day streak` : ''}` },
    { q: 'Average this week', a: avg ? `Feeling ${avg}` : 'No check-ins yet' },
    { q: 'Principles practiced', a: practiced.length ? `${practiced.length} of 12` : 'None yet' },
  ];

  const awareness = w.avgStress === null
    ? 'You have not checked in yet. A 30-second daily check-in helps you notice how pressure builds — for example before court dates or after difficult calls.'
    : w.avgStress >= 3.5
      ? `Your check-ins show a heavy week (on average "${avg}"). That is understandable during a legal transition — and a signal to protect your basics: sleep, food, movement and support.`
      : `Your check-ins show you are holding steady this week (on average "${avg}"). Keep the routines that are working.`;

  const parts: string[] = [];
  if (s?.nextDate) parts.push(`Your next important date is ${s.nextDate.title} on ${formatDate(s.nextDate.date)}.`);
  if (s?.overdueMine.length) parts.push(`${s.overdueMine.length} of your to-dos are past due — clearing even one will lighten the load.`);
  if (s?.openQuestions.length) parts.push(`You have ${s.openQuestions.length} open question${s.openQuestions.length > 1 ? 's' : ''} ready for your next conversation with your lawyer.`);
  if (!parts.length) parts.push('Focus on what you can control: your preparation, your words and how you take care of yourself.');

  const actions: string[] = [];
  if (s?.overdueMine[0]) actions.push(`Finish or reschedule: "${s.overdueMine[0].title}".`);
  if (s?.nextDate) actions.push(`Prepare for ${s.nextDate.title}: list what to bring and one question to ask beforehand.`);
  if (s?.waitingOnLawyer.some((x) => x.overdue)) actions.push('Send a short, polite follow-up about what your lawyer said they would do.');
  actions.push(`Practice ${p.name} today: ${p.practice.title.toLowerCase()}.`);
  if (s && !s.nextDate) actions.push('Add your next court date or deadline so nothing catches you by surprise.');
  if (s && !s.openQuestions.length) actions.push('Write down one question you want answered at your next conversation with your lawyer.');
  actions.push('Check in tomorrow — 30 seconds is enough.');

  return {
    kind: 'member',
    title: 'Your Performance Wellness Report',
    subtitle: s?.case?.name ? `LawAid AI · ${s.case.name}` : 'LawAid AI',
    date: today,
    preparedFor: data.profile.name || undefined,
    answers,
    awareness,
    perspective: parts.join(' '),
    principle: { name: p.name, angle: p.angle, practiceTitle: p.practice.title, steps: p.practice.steps, reflect: p.reflect },
    actions: actions.slice(0, 3),
    support: w.todayCheckIn && w.todayCheckIn.stress >= 5 ? 'If things feel like too much, please reach out. In the US you can call or text 988 any time. If you are in danger, call 911.' : undefined,
    nextStep: {
      title: 'Go deeper with TRUFiT Mind Mastery',
      body: 'The foundational 30-day transformational program builds a simple daily routine — learn and commit in the morning, notice during the day, reflect in the evening.',
    },
  };
}
