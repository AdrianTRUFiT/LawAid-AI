// Core data model for the LawAid client workspace.
// Everything is stored on the user's device (localStorage + IndexedDB for files).

export type Representation = 'lawyer' | 'self' | 'looking';

export type CaseStage =
  | 'starting'
  | 'filed'
  | 'discovery'
  | 'negotiation'
  | 'hearing'
  | 'trial'
  | 'decision'
  | 'appeal'
  | 'closed';

export interface Case {
  id: string;
  name: string;
  caseType: string;
  myRole: string;
  court: string;
  caseNumber: string;
  otherParty: string;
  representation: Representation;
  stage: CaseStage;
  goals: string;
  budget?: number;
  createdAt: string;
}

export type ContactRole =
  | 'my_lawyer'
  | 'legal_staff'
  | 'other_lawyer'
  | 'other_party'
  | 'court'
  | 'witness'
  | 'support'
  | 'other';

export interface Contact {
  id: string;
  caseId: string;
  name: string;
  role: ContactRole;
  organization: string;
  phone: string;
  email: string;
  notes: string;
  createdAt: string;
}

export type DateKind = 'hearing' | 'deadline' | 'meeting' | 'call' | 'other';

export interface CaseDate {
  id: string;
  caseId: string;
  title: string;
  kind: DateKind;
  date: string; // YYYY-MM-DD (local)
  time: string; // HH:MM or ''
  location: string;
  notes: string;
  createdAt: string;
}

export type TaskOwner = 'me' | 'lawyer' | 'other';

export interface Task {
  id: string;
  caseId: string;
  title: string;
  owner: TaskOwner;
  dueDate: string; // '' when none
  notes: string;
  done: boolean;
  completedAt?: string;
  createdAt: string;
}

export type CommMethod = 'call' | 'email' | 'meeting' | 'video' | 'text' | 'letter';

export interface Communication {
  id: string;
  caseId: string;
  date: string;
  method: CommMethod;
  contactId: string; // '' when not linked
  initiatedBy: 'me' | 'them';
  summary: string;
  minutes?: number;
  createdAt: string;
}

export interface Question {
  id: string;
  caseId: string;
  text: string;
  answered: boolean;
  answer: string;
  answeredOn?: string;
  createdAt: string;
}

export const DOC_CATEGORIES = [
  'Court filing',
  'Court order',
  'Letter or email',
  'Contract or agreement',
  'Evidence',
  'Financial',
  'Medical',
  'Bill or invoice',
  'Personal notes',
  'Other',
] as const;
export type DocCategory = (typeof DOC_CATEGORIES)[number];

export interface CaseDocument {
  id: string;
  caseId: string;
  title: string;
  category: DocCategory;
  date: string;
  notes: string;
  sharedWithLawyer: boolean;
  fileName?: string;
  fileType?: string;
  fileSize?: number;
  createdAt: string;
}

export type CostKind = 'charge' | 'payment';

export interface Cost {
  id: string;
  caseId: string;
  date: string;
  description: string;
  kind: CostKind;
  category: string;
  amount: number;
  questioned: boolean;
  notes: string;
  createdAt: string;
}

export interface JournalEntry {
  id: string;
  caseId: string;
  date: string;
  title: string;
  body: string;
  important: boolean;
  createdAt: string;
}

export interface Profile {
  name: string;
  disclaimerAcceptedAt?: string;
}

// ---------------- Wellness (personal, not per-case) ----------------

export interface CheckIn {
  id: string;
  date: string; // YYYY-MM-DD
  stress: number; // 1 (calm) – 5 (overwhelmed)
  sleep: number; // 1 poorly – 3 well
  control: string; // "one thing I can control today"
  note: string;
  createdAt: string;
}

export interface PracticeLog {
  id: string;
  principleId: string;
  date: string;
  createdAt: string;
}

export type ControlZone = 'control' | 'influence' | 'release';

export interface ControlItem {
  id: string;
  text: string;
  zone: ControlZone;
  createdAt: string;
}

export interface ConversationPrep {
  id: string;
  title: string;
  fact: string;
  feeling: string;
  goal: string;
  nextAction: string;
  avoid: string;
  createdAt: string;
}

export interface Wellness {
  checkIns: CheckIn[];
  practices: PracticeLog[];
  reflections: Record<string, string>;
  controlItems: ControlItem[];
  conversations: ConversationPrep[];
}

export const emptyWellness = (): Wellness => ({ checkIns: [], practices: [], reflections: {}, controlItems: [], conversations: [] });

export interface AppData {
  version: number;
  profile: Profile;
  activeCaseId: string | null;
  cases: Case[];
  contacts: Contact[];
  dates: CaseDate[];
  tasks: Task[];
  communications: Communication[];
  questions: Question[];
  documents: CaseDocument[];
  costs: Cost[];
  journal: JournalEntry[];
  dismissedTips: string[];
  wellness: Wellness;
}

export type CollectionKey =
  | 'contacts'
  | 'dates'
  | 'tasks'
  | 'communications'
  | 'questions'
  | 'documents'
  | 'costs'
  | 'journal';

export type EntityOf<K extends CollectionKey> = AppData[K][number];

export const DATA_VERSION = 1;

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    profile: { name: '' },
    activeCaseId: null,
    cases: [],
    contacts: [],
    dates: [],
    tasks: [],
    communications: [],
    questions: [],
    documents: [],
    costs: [],
    journal: [],
    dismissedTips: [],
    wellness: emptyWellness(),
  };
}
