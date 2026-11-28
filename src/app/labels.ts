import type { CaseStage, CommMethod, ContactRole, DateKind, Representation, TaskOwner } from './types';

export const REPRESENTATION_LABELS: Record<Representation, string> = {
  lawyer: 'I have a lawyer',
  self: 'I am representing myself',
  looking: 'I am looking for a lawyer',
};

export const STAGES: { id: CaseStage; label: string; help: string }[] = [
  { id: 'starting', label: 'Getting started', help: 'Gathering information, finding a lawyer, or deciding next steps.' },
  { id: 'filed', label: 'Case filed', help: 'Paperwork has been filed with the court and the other side has been notified.' },
  { id: 'discovery', label: 'Exchanging information', help: 'Both sides share documents and answer questions ("discovery").' },
  { id: 'negotiation', label: 'Negotiation / mediation', help: 'Trying to reach an agreement without a trial.' },
  { id: 'hearing', label: 'Hearings', help: 'Appearing before the judge on specific issues.' },
  { id: 'trial', label: 'Trial', help: 'The judge (or jury) hears the full case and evidence.' },
  { id: 'decision', label: 'Decision / order', help: 'The court has made a decision or issued an order.' },
  { id: 'appeal', label: 'Appeal', help: 'Asking a higher court to review the decision.' },
  { id: 'closed', label: 'Closed', help: 'The matter is finished.' },
];

export const stageLabel = (s: CaseStage) => STAGES.find((x) => x.id === s)?.label ?? s;

export const CASE_TYPES = [
  'Family / divorce / custody',
  'Personal injury',
  'Employment',
  'Housing / landlord-tenant',
  'Criminal',
  'Immigration',
  'Business / contract',
  'Debt / bankruptcy',
  'Estate / probate',
  'Other',
];

export const CONTACT_ROLE_LABELS: Record<ContactRole, string> = {
  my_lawyer: 'My lawyer',
  legal_staff: "My lawyer's office (paralegal, assistant)",
  other_lawyer: "Other side's lawyer",
  other_party: 'Other party',
  court: 'Court / clerk',
  witness: 'Witness',
  support: 'Support person',
  other: 'Other',
};

export const DATE_KIND_LABELS: Record<DateKind, string> = {
  hearing: 'Court hearing',
  deadline: 'Deadline',
  meeting: 'Meeting with lawyer',
  call: 'Scheduled call',
  other: 'Other',
};

export const OWNER_LABELS: Record<TaskOwner, string> = {
  me: 'Me',
  lawyer: 'My lawyer',
  other: 'Someone else',
};

export const COMM_METHOD_LABELS: Record<CommMethod, string> = {
  call: 'Phone call',
  email: 'Email',
  meeting: 'In-person meeting',
  video: 'Video call',
  text: 'Text message',
  letter: 'Letter',
};

export const COST_CATEGORIES = [
  'Lawyer fees',
  'Retainer',
  'Court fees',
  'Expert / consultant',
  'Copies / postage',
  'Travel',
  'Other',
];
