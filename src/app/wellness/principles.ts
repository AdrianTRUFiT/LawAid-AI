// TRUFiT Performance Wellness — the twelve "Under Pressure" principles.
//
// SOURCE (founder records, Notion):
//  - Lane names & order: "PW-001 — Performance Under Pressure | KCC-001 12-Lane Editorial Pilot",
//    section 3 "Twelve actual lane assignments" (founder-approved lane identities, 13 Nov 2026).
//  - Lens / mandate and boundaries: "Perform Under Pressure Architecture Document" PUP-ARCH-001
//    (APPROVED & FROZEN), 14-Notebook Knowledge Routing Matrix.
//  - Breathing wording: "Under Pressure — Divorce & Rebuilding" founder editorial direction (24 Nov 2026).
// The names, angles and boundaries come from those records. The plain-language explanations,
// practices and reflection prompts below are ADAPTATIONS for people in divorce / legal transitions
// and are marked for founder review before public launch (see README "Launch blockers").

export interface Principle {
  id: string;
  number: number;
  name: string;
  /** Founder lane angle (KCC-001). */
  angle: string;
  /** Plain-language meaning in a legal / family transition. */
  meaning: string;
  whenItHelps: string;
  practice: { title: string; steps: string[] };
  reflect: string;
  /** Safety or scope note required by the founder's content gate (PUP-ARCH-001). */
  boundary?: string;
}

export const PRINCIPLES: Principle[] = [
  {
    id: 'plan',
    number: 1,
    name: 'Plan Under Pressure',
    angle: 'Anticipate the stakes and choose one priority.',
    meaning:
      'When everything feels urgent, nothing gets done well. Planning under pressure means turning chaos into a short list and choosing the one thing that matters most right now.',
    whenItHelps: 'When you feel behind, overwhelmed by paperwork, or unsure where to start.',
    practice: {
      title: 'The next controllable action',
      steps: [
        'Write down everything on your mind about the case — no order, no judgment.',
        'Circle what is due soonest or has the biggest consequence.',
        'Choose ONE next action you can finish today, even a small one (e.g. "find last year\'s tax return").',
        'Add it to your to-dos with a time. Leave the rest for later.',
      ],
    },
    reflect: 'What is the one thing that, if I did it today, would make tomorrow easier?',
  },
  {
    id: 'routine',
    number: 2,
    name: 'Routine Under Pressure',
    angle: 'Repeatable habit anchors when circumstances shift.',
    meaning:
      'Legal stress disrupts sleep, meals and schedules. A few small anchors — not a perfect routine — keep you functioning when life is unpredictable.',
    whenItHelps: 'When days feel chaotic, or after a move, a schedule change or a new custody arrangement.',
    practice: {
      title: 'Your minimum routine',
      steps: [
        'Pick one morning anchor (e.g. water and five quiet minutes before your phone).',
        'Pick one evening anchor (e.g. write tomorrow\'s top task, then screens off).',
        'Pick one weekly anchor (e.g. a 20-minute "case admin" block every Sunday).',
        'If a day falls apart, just do the smallest version of each.',
      ],
    },
    reflect: 'Which small habit keeps me steady, and how can I protect it this week?',
  },
  {
    id: 'prepare',
    number: 3,
    name: 'Prepare Under Pressure',
    angle: 'Rehearse uncertainty instead of perfect conditions.',
    meaning:
      'Preparation is not about predicting everything. It is about deciding ahead of time how you will handle surprises, delays and difficult moments.',
    whenItHelps: 'Before a hearing, mediation, deposition, or a meeting with your lawyer.',
    practice: {
      title: 'If–then rehearsal',
      steps: [
        'Name the upcoming moment (e.g. "mediation on the 14th").',
        'List three things that could go differently than you hope.',
        'For each, write: "If that happens, then I will…" (pause, ask for a break, check with my lawyer).',
        'Pack or list what you need to bring the day before.',
      ],
    },
    reflect: 'What surprise am I most worried about, and what is my calm response if it happens?',
  },
  {
    id: 'focus',
    number: 4,
    name: 'Focus Under Pressure',
    angle: 'Identify attention drift and return to the next relevant cue.',
    meaning:
      'Worry pulls your attention to the past and the "what ifs". Focus means noticing the drift and bringing yourself back to the task in front of you — without beating yourself up.',
    whenItHelps: 'When you can\'t concentrate, keep re-reading the same email, or lose hours to worry.',
    practice: {
      title: 'One-task sprint',
      steps: [
        'Choose one task and set a timer for 15 minutes.',
        'Put your phone face down and close other tabs.',
        'When your mind wanders to the case, write the thought on paper and return to the task.',
        'When the timer ends, take a 3-minute break before deciding what\'s next.',
      ],
    },
    reflect: 'What pulls my attention away most often, and what helps me come back?',
    boundary: 'This is an everyday focus practice, not a test or treatment for attention conditions.',
  },
  {
    id: 'rebuild',
    number: 5,
    name: 'Rebuild Under Pressure',
    angle: 'Recover after a setback without false success stories.',
    meaning:
      'Divorce and legal battles can change your home, finances, routines and sense of who you are. Rebuilding is gradual: one honest step at a time toward the life you want next.',
    whenItHelps: 'After a hard ruling, a loss, a move, or when you feel like you are starting over.',
    practice: {
      title: 'Honest next chapter',
      steps: [
        'Write what has actually changed — facts only.',
        'Write what you still have: people, skills, strengths, routines.',
        'Name one area to rebuild first (home, income, health, relationships).',
        'Choose one small step for that area this week.',
      ],
    },
    reflect: 'What is still mine, and what is one thing I want to build next?',
    boundary: 'For deep grief or trauma, a licensed counselor can help in ways this app cannot.',
  },
  {
    id: 'think',
    number: 6,
    name: 'Think Under Pressure',
    angle: 'Make deliberate decisions when choices compete.',
    meaning:
      'Stress makes every decision feel huge and urgent. Thinking under pressure means slowing down, separating facts from fears, and getting the information you need before you choose.',
    whenItHelps: 'When you face a settlement offer, a big financial choice, or feel stuck between options.',
    practice: {
      title: 'Decision triage',
      steps: [
        'Write the decision in one sentence.',
        'Ask: when does this really need to be decided?',
        'List what you know (facts) and what you are assuming (fears).',
        'Write the questions you need answered — then ask your lawyer or adviser before deciding.',
      ],
    },
    reflect: 'Am I deciding based on facts, or on how afraid I feel right now?',
    boundary: 'This helps you organize your thinking. It is not legal or financial advice — major decisions belong with your lawyer or adviser.',
  },
  {
    id: 'coach',
    number: 7,
    name: 'Coach Under Pressure',
    angle: 'Support confidence through better questions and feedback.',
    meaning:
      'You may be supporting children or family while going through this yourself. Coaching under pressure means asking good questions, listening, and encouraging — including the way you talk to yourself.',
    whenItHelps: 'When your children are struggling, or when your inner voice is harsh.',
    practice: {
      title: 'Three good questions',
      steps: [
        'Ask (a child, or yourself): "What was hard today?"',
        'Then: "What went a little better than expected?"',
        'Then: "What would help tomorrow?"',
        'Listen without fixing, judging, or bringing up the other parent.',
      ],
    },
    reflect: 'If a friend were in my situation, what would I tell them?',
    boundary: 'Keep children out of adult disputes and never ask them to choose sides or carry messages.',
  },
  {
    id: 'breathe',
    number: 8,
    name: 'Breathe Under Pressure',
    angle: 'Gentle breath awareness as a voluntary reset cue.',
    meaning:
      'When stress rises, your body reacts first — racing heart, tight chest, shallow breath. A few slow breaths can help you settle enough to think clearly again.',
    whenItHelps: 'Before a call, a hearing, or replying to a message that upset you.',
    practice: {
      title: '4-in, 6-out reset',
      steps: [
        'If you are otherwise breathing comfortably, sit or stand and relax your shoulders.',
        'Breathe in gently through your nose for about four seconds.',
        'Breathe out slowly for about six seconds. Don\'t force or hold your breath.',
        'Repeat for several cycles. Stop if you feel uncomfortable or dizzy.',
      ],
    },
    reflect: 'Where do I feel pressure in my body, and what helps it ease?',
    boundary: 'A wellness exercise, not a treatment. New, severe or unexplained breathing difficulty needs medical evaluation.',
  },
  {
    id: 'reset',
    number: 9,
    name: 'Reset Under Pressure',
    angle: 'Pause, recover and re-engage after a mistake.',
    meaning:
      'You will have bad days — a sharp reply, a missed deadline, a spiral of worry. Resetting means interrupting the spiral quickly so one bad moment doesn\'t become a bad week.',
    whenItHelps: 'After an argument, bad news, or a day where nothing went right.',
    practice: {
      title: 'The 24-hour reset',
      steps: [
        'Stop: step away from the screen or conversation.',
        'Change your state: walk, shower, drink water, or step outside.',
        'Name what happened in one sentence, without blame.',
        'Choose one small action to restart (one email, one to-do, one early night).',
      ],
    },
    reflect: 'What usually starts my spiral, and what is my fastest way back?',
  },
  {
    id: 'athlete',
    number: 10,
    name: 'Athlete Under Pressure',
    angle: 'Handle mistakes and regain readiness when it counts.',
    meaning:
      'Court days and mediation are like game days: you prepare, you show up, and you recover from mistakes in the moment. Athletes use routines to perform when it matters — so can you.',
    whenItHelps: 'On the morning of a hearing, mediation, or an important meeting.',
    practice: {
      title: 'Game-day routine',
      steps: [
        'Night before: lay out clothes, documents, directions and parking.',
        'Morning: eat something, arrive early, and do one breathing reset.',
        'During: if something goes wrong, take one breath and return to your next point.',
        'After: write three things you learned, then rest.',
      ],
    },
    reflect: 'What helps me show up as my best self on the days that matter?',
  },
  {
    id: 'respond',
    number: 11,
    name: 'Respond Under Pressure',
    angle: 'Choose communication and behavior under interpersonal stress.',
    meaning:
      'Messages from the other side can trigger anger, fear or hurt. Responding under pressure means protecting the gap between what you feel and what you send — because what you write may end up in front of a judge.',
    whenItHelps: 'Before replying to your ex, the other side, or anyone involved in the case.',
    practice: {
      title: 'Before you respond',
      steps: [
        'Wait. Unless it is urgent, give it at least an hour.',
        'Separate the fact (what they asked or said) from your feeling about it.',
        'Write a reply that is brief, factual, and polite — about the issue, not the person.',
        'Ask: "Would I be comfortable if a judge read this?" Then send, or ask your lawyer first.',
      ],
    },
    reflect: 'What do I want my words to accomplish — and will this reply do that?',
    boundary:
      'If you feel unsafe or are experiencing abuse, contact the National Domestic Violence Hotline (1-800-799-7233) or 911. This app cannot help with safety emergencies.',
  },
  {
    id: 'believe',
    number: 12,
    name: 'Believe Under Pressure',
    angle: 'Earn confidence through evidence and consistent actions.',
    meaning:
      'Confidence doesn\'t come from telling yourself everything will be fine. It comes from evidence: the things you\'ve already handled, and the small promises you keep to yourself.',
    whenItHelps: 'When you doubt yourself, feel powerless, or think you can\'t get through this.',
    practice: {
      title: 'Evidence log',
      steps: [
        'Write three hard things you have already gotten through in this case or in life.',
        'Write one thing you did well this week — however small.',
        'Make one small promise to yourself for tomorrow, and keep it.',
        'Come back and add to the list whenever doubt shows up.',
      ],
    },
    reflect: 'What evidence do I have that I can handle hard things?',
  },
];

export const principleById = (id: string) => PRINCIPLES.find((p) => p.id === id);

/** Principle suggested for today (rotates daily; steadier ones when stress is high). */
export function principleForToday(dateISO: string, stress?: number): Principle {
  if (stress !== undefined && stress >= 4) {
    const calm = ['breathe', 'reset', 'plan', 'respond'];
    const day = Number(dateISO.slice(8, 10));
    return principleById(calm[day % calm.length])!;
  }
  const [y, m, d] = dateISO.split('-').map(Number);
  const start = Date.UTC(y, 0, 1);
  const dayOfYear = Math.floor((Date.UTC(y, m - 1, d) - start) / 86_400_000);
  return PRINCIPLES[dayOfYear % PRINCIPLES.length];
}

export const STRESS_LEVELS = [
  { value: 1, label: 'Calm' },
  { value: 2, label: 'Okay' },
  { value: 3, label: 'Tense' },
  { value: 4, label: 'Stressed' },
  { value: 5, label: 'Overwhelmed' },
] as const;

export const SLEEP_LEVELS = [
  { value: 1, label: 'Poorly' },
  { value: 2, label: 'Okay' },
  { value: 3, label: 'Well' },
] as const;
