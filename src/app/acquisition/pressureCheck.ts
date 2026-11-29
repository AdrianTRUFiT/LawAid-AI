// The Pressure Check — LawAid AI's free, immediate-value entry experience (acquisition journey):
//   relatable campaign question → personal concern → 2–3 adaptive questions → instant Performance
//   Wellness insight → purchase LawAid AI, or request the personalized report by email.
//
// Classification reuses the existing AIOP engine (src/lib/aiop): pressure category, posture,
// urgency and risk signals come from interpretAiopSession, unchanged. This file adds the
// customer-facing language and maps each concern to a TRUFiT Under Pressure principle.
// Rule-based and deterministic — no AI model or ongoing API cost.

import { interpretAiopSession } from '../../lib/aiop/aiopInterpreter';
import type { AiopSessionState } from '../../lib/aiop/aiopContracts';
import { principleById } from '../wellness/principles';
import type { Report } from '../reports/report';

export type Concern = 'deadline' | 'communication' | 'money' | 'uncertainty' | 'evidence' | 'emotional';

export interface Option {
  value: string;
  label: string;
}

export interface Question {
  id: 'detail' | 'posture' | 'steady';
  prompt: string;
  options: Option[];
}

/** Seasonal TRUFiT campaign hooks (founder concepts). Select with ?campaign=<id>. Headline copy is draft for founder review. */
export const CAMPAIGNS: Record<string, { name: string; headline: string; sub: string }> = {
  default: { name: 'Pressure Check', headline: 'What is weighing on you most right now?', sub: 'Answer three quick questions and get a personal Performance Wellness insight — free, in about a minute.' },
  holidays: {
    name: 'The Cost of the Holidays',
    headline: "The holidays don't stop when your life falls apart. What's weighing on you most?",
    sub: 'Schedules, money, family and expectations all collide this time of year. Take a minute to name what matters most.',
  },
  receipt: {
    name: 'Not everything comes with a receipt',
    headline: 'Not everything comes with a receipt. What is this season really costing you?',
    sub: 'Some costs show up on a statement. Others show up in your sleep, your patience and your focus.',
  },
  reflect: {
    name: 'Tired of making resolutions?',
    headline: "Tired of making resolutions? Maybe it's time to reflect. What's weighing on you?",
    sub: 'Before you plan the year ahead, take a minute to see where you are right now.',
  },
  resilience: {
    name: 'Forget resolutions. Build resilience.',
    headline: 'Forget resolutions. Build resilience. Where is the pressure coming from?',
    sub: 'Resilience starts with knowing what you are carrying. Three quick questions.',
  },
};

export const CONCERNS: { value: Concern; label: string }[] = [
  { value: 'deadline', label: 'A court date or deadline' },
  { value: 'communication', label: 'Dealing with my ex or the other side' },
  { value: 'money', label: 'Money and legal costs' },
  { value: 'uncertainty', label: "Not knowing what happens next" },
  { value: 'evidence', label: 'Paperwork and records' },
  { value: 'emotional', label: "Feeling overwhelmed and worn down" },
];

// AIOP pressure category for each concern.
const AIOP_PRESSURE: Record<Concern, string> = {
  deadline: 'deadline',
  communication: 'communication',
  money: 'money',
  uncertainty: 'uncertainty',
  evidence: 'evidence',
  emotional: 'other',
};

const DETAIL: Record<Concern, { prompt: string; options: (Option & { risk: string })[] }> = {
  deadline: {
    prompt: 'When is it?',
    options: [
      { value: 'week', label: 'Within the next week', risk: 'timeline' },
      { value: 'month', label: 'Within the next month', risk: 'timeline' },
      { value: 'unsure', label: "I'm not sure of the date", risk: 'unknown' },
    ],
  },
  communication: {
    prompt: 'When you hear from them, what usually happens?',
    options: [
      { value: 'react', label: 'I react before I think', risk: 'misunderstanding' },
      { value: 'avoid', label: 'I avoid replying', risk: 'misunderstanding' },
      { value: 'argue', label: 'It turns into an argument', risk: 'position' },
    ],
  },
  money: {
    prompt: 'What worries you most about money?',
    options: [
      { value: 'fees', label: 'Legal fees adding up', risk: 'money' },
      { value: 'after', label: "What I'll have when this is over", risk: 'money' },
      { value: 'bills', label: "Bills I don't fully understand", risk: 'documentation' },
    ],
  },
  uncertainty: {
    prompt: 'What would help most right now?',
    options: [
      { value: 'next', label: 'Knowing my next step', risk: 'unknown' },
      { value: 'process', label: 'Understanding how this process works', risk: 'unknown' },
      { value: 'right', label: "Knowing I'm doing things right", risk: 'position' },
    ],
  },
  evidence: {
    prompt: 'Where are your important papers right now?',
    options: [
      { value: 'scattered', label: 'Scattered across email, phone and paper', risk: 'documentation' },
      { value: 'partial', label: 'Some organized, some missing', risk: 'documentation' },
      { value: 'unknown', label: "I'm not sure what I need", risk: 'unknown' },
    ],
  },
  emotional: {
    prompt: "What's hardest right now?",
    options: [
      { value: 'sleep', label: 'Sleeping and switching off', risk: 'unknown' },
      { value: 'calm', label: 'Staying calm with the other side', risk: 'misunderstanding' },
      { value: 'alone', label: 'Feeling alone with all of it', risk: 'unknown' },
    ],
  },
};

const POSTURE: Question = {
  id: 'posture',
  prompt: 'Who is helping you with this?',
  options: [
    { value: 'represented', label: 'I have a lawyer' },
    { value: 'solo', label: "I'm handling it myself" },
    { value: 'transitioning', label: "I'm changing or looking for help" },
    { value: 'uncertain', label: "I'm not sure yet" },
  ],
};

const STEADY: Question = {
  id: 'steady',
  prompt: 'How steady do you feel today?',
  options: [
    { value: 'low', label: 'Barely holding on' },
    { value: 'mid', label: 'Up and down' },
    { value: 'high', label: 'Mostly steady' },
  ],
};

export function questionsFor(concern: Concern): Question[] {
  const d = DETAIL[concern];
  return [{ id: 'detail', prompt: d.prompt, options: d.options.map(({ value, label }) => ({ value, label })) }, POSTURE, STEADY];
}

export interface PressureAnswers {
  concern: Concern;
  detail: string;
  posture: string;
  steady: string;
}

const PRINCIPLE_FOR: Record<Concern, string> = {
  deadline: 'prepare',
  communication: 'respond',
  money: 'think',
  uncertainty: 'plan',
  evidence: 'focus',
  emotional: 'breathe',
};

const AWARENESS: Record<Concern, string> = {
  deadline: 'A date you can\'t move puts everything else under a clock. That pressure is real — and it tends to make people either freeze or rush.',
  communication: 'Contact with the other side is where pressure turns into words you can\'t take back. What you send can shape how you are seen.',
  money: 'Money worries during a legal case are heavy because they are about now and about your future at the same time.',
  uncertainty: 'Not knowing what comes next is one of the most draining kinds of pressure. Your mind keeps scanning for answers it doesn\'t have yet.',
  evidence: 'When papers are scattered, every request or deadline turns into a search — and a search under pressure feels like a threat.',
  emotional: 'Running on empty is not a weakness. It is what happens when pressure goes on for a long time without a break.',
};

const ACTIONS: Record<Concern, string[]> = {
  deadline: [
    'Write the date, time and place somewhere you will see it daily — and add a reminder two days before.',
    'List what you need to bring or prepare, then pick one item to finish today.',
    'Write down two questions to ask before that date, so nothing is left until the last minute.',
  ],
  communication: [
    'Before replying to anything that upsets you, wait at least an hour unless it is truly urgent.',
    'Keep replies brief, factual and polite — about the issue, not the person.',
    'Ask yourself: "Would I be comfortable if a judge read this?" before you send it.',
  ],
  money: [
    'Make one list: what you have been billed, what you have paid, and what you still owe.',
    'Flag any charge you don\'t understand and ask about it calmly, in writing.',
    'Write your monthly essentials so decisions are based on numbers, not fear.',
  ],
  uncertainty: [
    'Write down everything on your mind, then circle the one thing with the nearest deadline.',
    'Turn that one thing into a single action you can finish today.',
    'Write the three questions you most need answered and who can answer each one.',
  ],
  evidence: [
    'Choose one place for everything: one folder, one app, one list.',
    'Start with the five most important documents — court papers first.',
    'For each, note the date, what it shows, and where the original is kept.',
  ],
  emotional: [
    'Take 90 seconds now: relax your shoulders, breathe in for about four seconds and out for about six, a few times.',
    'Protect one small routine today — a walk, a proper meal, or an earlier night.',
    'Tell one person you trust how you are actually doing.',
  ],
};

const DETAIL_NOTE: Record<string, string> = {
  week: 'With the date this close, preparation matters more than perfection.',
  unsure: 'Finding out the exact date is your first priority — uncertainty about the date itself adds pressure to everything else.',
  react: 'Reacting first is the body\'s response to threat. A short pause gives your judgment time to catch up.',
  avoid: 'Avoiding replies can feel safer, but unanswered messages often grow. A short, calm reply usually ends the pressure sooner.',
  argue: 'When conversations become arguments, the issue gets lost. Keeping messages short and written helps.',
  fees: 'Costs feel less frightening once they are written down in one place.',
  after: 'Your future feels uncertain because the numbers are not settled yet — that is normal at this stage.',
  bills: 'Not understanding a bill is a reason to ask, not a reason to worry quietly.',
  next: 'You don\'t need the whole plan — you need the next step.',
  process: 'Most legal processes follow predictable stages, even when your case feels unique.',
  right: 'Doubting yourself is common when the stakes are high. Small, consistent actions build real confidence.',
  scattered: 'The problem is usually not missing information — it\'s missing structure.',
  partial: 'You are closer than you think. The gaps can be listed and filled one at a time.',
  unknown: 'Start with what you have been given by the court or the other side. Your lawyer or court self-help center can tell you what else you need.',
  sleep: 'Sleep is often the first thing pressure takes — and the thing that makes everything else harder.',
  calm: 'Staying calm is a skill you can practice, not a personality trait you either have or don\'t.',
  alone: 'Feeling alone makes pressure heavier. Connection is part of getting through this, not a luxury.',
};

/** Build the immediate insight (in the shared one-page report format) from the answers. */
export function buildPressureInsight(a: PressureAnswers, campaignId = 'default', today = new Date().toISOString().slice(0, 10)): Report {
  const detail = DETAIL[a.concern].options.find((o) => o.value === a.detail);
  const state = {
    sessionId: 'pressure-check',
    capturedSignal: { signalId: 'pressure-check', source: 'lawaid-pressure-check', signalCategory: campaignId },
    startedAt: today,
    currentStage: 'handoff',
    responses: {
      pressure: { questionId: 'pressure', value: AIOP_PRESSURE[a.concern] },
      risk: { questionId: 'risk', value: detail?.risk ?? 'unknown' },
      posture: { questionId: 'posture', value: a.posture },
    },
    completedStages: [],
  } as unknown as AiopSessionState;
  const aiop = interpretAiopSession(state);

  const lowSteady = a.steady === 'low';
  const principleId = a.concern === 'emotional' ? (a.detail === 'calm' ? 'respond' : 'breathe') : lowSteady ? 'breathe' : PRINCIPLE_FOR[a.concern];
  const p = principleById(principleId)!;
  const concernLabel = CONCERNS.find((c) => c.value === a.concern)!.label;
  const postureLabel = POSTURE.options.find((o) => o.value === a.posture)?.label ?? '';
  const steadyLabel = STEADY.options.find((o) => o.value === a.steady)?.label ?? '';

  const perspective = [
    DETAIL_NOTE[a.detail],
    a.concern === 'emotional' ? '' : aiop.insight.trustSummary,
    a.posture === 'represented'
      ? 'You have a lawyer — the more organized and prepared you are, the more you get from every conversation (and every billed hour).'
      : a.posture === 'solo'
        ? 'Handling this yourself takes courage. Courts often have self-help centers, and legal aid may be available — you don\'t have to do every part alone.'
        : 'While your support is changing, keeping your own records and dates in one place protects you.',
  ]
    .filter(Boolean)
    .join(' ');

  const actions = [...ACTIONS[a.concern]];
  if (lowSteady && a.concern !== 'emotional') actions[2] = 'Take 90 seconds to breathe slowly before your next task — and tell one person you trust how you are doing.';

  return {
    kind: 'pressure-check',
    title: 'Your Performance Wellness Insight',
    subtitle: concernLabel,
    date: today,
    campaign: CAMPAIGNS[campaignId]?.name,
    urgency: aiop.urgency,
    answers: [
      { q: 'What is weighing on you most', a: concernLabel },
      { q: DETAIL[a.concern].prompt, a: detail?.label ?? '' },
      { q: POSTURE.prompt, a: postureLabel },
      { q: STEADY.prompt, a: steadyLabel },
    ],
    awareness: AWARENESS[a.concern],
    perspective,
    principle: { name: p.name, angle: p.angle, practiceTitle: p.practice.title, steps: p.practice.steps, reflect: p.reflect },
    actions,
    support: lowSteady
      ? 'If things feel like too much, please reach out. In the US you can call or text 988 any time. If you are in danger, call 911.'
      : undefined,
    nextStep: {
      title: 'Keep this momentum going',
      body: 'LawAid AI organizes your dates, documents, costs and questions in one private place, and gives you the full 12 Under Pressure principles with daily check-ins and practical tools — $49.99 once, yours to keep.',
    },
  };
}
