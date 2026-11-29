// Divorce, separation and legal-transition education. General information only — not legal advice.
// Written for ordinary people; every topic ends with questions to ask a lawyer, which the user
// can add to their question list in one tap.

export interface GuideTopic {
  id: string;
  title: string;
  summary: string;
  points: string[];
  ask: string[];
  principle?: string; // related Under Pressure principle id
}

export const DIVORCE_TOPICS: GuideTopic[] = [
  {
    id: 'first-steps',
    title: 'The first days: what to do (and not do)',
    summary: 'When papers arrive or you decide to separate, a few calm steps protect you more than anything you do in a panic.',
    points: [
      'If you have been served with court papers, find the deadline to respond right away. Missing it can mean decisions are made without you.',
      'Don\'t sign anything you don\'t fully understand, even if you\'re pressured to "just get it done."',
      'Make copies of important documents (tax returns, bank and retirement statements, deeds, loan papers) and keep them somewhere safe.',
      'Don\'t move, hide or spend large amounts of shared money. It can hurt your credibility and your case.',
      'Talk to a lawyer early, even just for a consultation. If cost is a concern, look for legal aid, a court self-help center, or limited-scope help.',
    ],
    ask: ['What is my deadline to respond, and what happens if I miss it?', 'What should I do — and avoid doing — in the next 30 days?', 'Are there any temporary orders I should know about or ask for?'],
    principle: 'plan',
  },
  {
    id: 'money',
    title: 'Money and documents to gather',
    summary: 'Divorce runs on financial information. Gathering it early saves time, stress and legal fees.',
    points: [
      'Income: recent pay stubs, the last 2–3 years of tax returns, and any business or side income.',
      'Accounts: bank, savings, retirement, investment and credit card statements (ideally the last 12 months).',
      'Property and debts: mortgage, car loans, student loans, property you owned before the marriage.',
      'Your monthly budget: what it really costs you to live, now and after separation.',
      'Keep everything in one place (the Documents section is a good start) and note where originals are kept.',
    ],
    ask: ['What financial documents do you need from me, and by when?', 'How is property and debt usually divided where I live?', 'Should I open my own bank account or change anything about joint accounts?'],
    principle: 'prepare',
  },
  {
    id: 'children',
    title: 'Children and co-parenting',
    summary: 'Children cope best when adults keep conflict away from them and keep routines as steady as possible.',
    points: [
      'Keep children out of adult disputes. Don\'t ask them to pass messages, keep secrets, or choose sides.',
      'Don\'t criticize the other parent in front of them, even when you feel it\'s deserved.',
      'Follow current custody or parenting orders, even when you disagree. Raise disagreements through your lawyer or the court.',
      'Keep a simple record of schedule changes, missed exchanges and important events — dates and facts, not opinions.',
      'Tell children what is changing in simple, age-appropriate words, and reassure them it is not their fault.',
    ],
    ask: ['What parenting schedule is realistic to ask for?', 'How should I handle holiday and birthday arrangements?', 'What should I document, and what should I not do?'],
    principle: 'coach',
  },
  {
    id: 'communicating',
    title: 'Communicating with your ex or the other side',
    summary: 'Assume anything you write could be read by a judge. Calm, short messages protect you and keep things moving.',
    points: [
      'Keep messages brief, informative, friendly and firm — about the issue, not the person.',
      'Wait before replying to anything that upsets you. Unless it\'s urgent, an hour (or a night) helps.',
      'Use writing (email, text or a co-parenting app) for important arrangements so there is a clear record.',
      'Don\'t post about the case, your ex, or your feelings about it on social media.',
      'If you feel unsafe, stop direct contact and talk to your lawyer or a domestic violence advocate.',
    ],
    ask: ['Is it okay for me to talk directly with the other party?', 'Should we use a co-parenting app or another method?', 'Is there anything I have already said or written that I should tell you about?'],
    principle: 'respond',
  },
  {
    id: 'housing',
    title: 'Home and housing changes',
    summary: 'Leaving or selling a family home is both practical and emotional. Plan the practical part so you have room for the emotional part.',
    points: [
      'Read exactly what an order says. For example, an order to list a house for sale by a date is different from an order to move out by that date.',
      'Make a realistic timeline: where you will live, moving costs, school and work logistics, pets.',
      'Keep children\'s routines and meaningful traditions where you can — they matter more than the house itself.',
      'Before moving out, ask your lawyer how it could affect property or parenting decisions.',
    ],
    ask: ['Could moving out affect my rights to the home or my parenting time?', 'What does the order require, exactly, and by when?', 'Who pays the mortgage and bills until the home is sold?'],
    principle: 'rebuild',
  },
  {
    id: 'mediation',
    title: 'Mediation and settlement',
    summary: 'Most cases settle. Going in prepared — knowing your priorities — helps you make good decisions under pressure.',
    points: [
      'A mediator helps both sides reach an agreement but doesn\'t decide the case.',
      'Before mediation, write your top three priorities and what you could be flexible on.',
      'You can ask for a break at any time. Use it to breathe, think, and talk to your lawyer.',
      'Don\'t agree to anything you don\'t understand. It\'s okay to say "I need time to think about this."',
    ],
    ask: ['What are realistic outcomes for my priorities?', 'What should I bring to mediation?', 'If we reach an agreement, when does it become final?'],
    principle: 'think',
  },
  {
    id: 'court-day',
    title: 'Getting ready for court',
    summary: 'A court day is a performance day. Preparation and a simple routine help you show up as your best self.',
    points: [
      'Confirm the date, time, courtroom and whether it is in person or by video. Arrive early.',
      'Dress as you would for an important job interview. Bring copies of key documents and a notepad.',
      'Speak to the judge respectfully, answer the question asked, and it\'s okay to say "I don\'t understand" or "I don\'t know."',
      'Stay calm when the other side speaks, even if you disagree. Write a note to your lawyer instead of reacting.',
      'Afterwards, write down what happened and what comes next while it\'s fresh.',
    ],
    ask: ['What will happen at this hearing, and how long will it take?', 'Will I need to speak? What should I say?', 'What should I bring?'],
    principle: 'athlete',
  },
  {
    id: 'self',
    title: 'Taking care of yourself through it',
    summary: 'Legal challenges are marathons. Your health, sleep and support network are part of how you get through.',
    points: [
      'Grief, anger, fear and relief can all show up — sometimes on the same day. That\'s normal.',
      'Protect the basics: sleep, food, movement, and time with people who are good for you.',
      'Limit how much time you spend thinking or talking about the case. Schedule "case time" instead of letting it take over every day.',
      'A licensed counselor or therapist can help you process the changes. Many offer sliding-scale fees.',
      'If you ever feel hopeless or think about harming yourself, call or text 988 (US) right away.',
    ],
    ask: ['How long is my case likely to take, so I can plan for it?', 'What can I stop worrying about right now?'],
    principle: 'routine',
  },
];
