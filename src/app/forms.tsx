import React, { createContext, useCallback, useContext, useRef, useState } from 'react';
import { Trash2, Upload, Paperclip } from 'lucide-react';
import { useStore, useToast } from './store';
import { Button, Checkbox, Field, FormModal, Select, TextArea, TextInput, useConfirm } from './ui';
import {
  Case,
  CaseDate,
  CaseDocument,
  CollectionKey,
  Communication,
  Contact,
  Cost,
  DOC_CATEGORIES,
  JournalEntry,
  Question,
  Task,
} from './types';
import {
  CASE_TYPES,
  COMM_METHOD_LABELS,
  CONTACT_ROLE_LABELS,
  COST_CATEGORIES,
  DATE_KIND_LABELS,
  OWNER_LABELS,
  REPRESENTATION_LABELS,
  STAGES,
} from './labels';
import { formatBytes, isValidISODate, todayISO } from './utils';
import { fileStore } from './fileStore';

export const MAX_FILE_BYTES = 25 * 1024 * 1024;

export type EditorRequest =
  | { kind: 'date'; item?: CaseDate; preset?: Partial<CaseDate> }
  | { kind: 'task'; item?: Task; preset?: Partial<Task> }
  | { kind: 'communication'; item?: Communication; preset?: Partial<Communication> }
  | { kind: 'question'; item?: Question; preset?: Partial<Question> }
  | { kind: 'document'; item?: CaseDocument; preset?: Partial<CaseDocument> }
  | { kind: 'cost'; item?: Cost; preset?: Partial<Cost> }
  | { kind: 'journal'; item?: JournalEntry; preset?: Partial<JournalEntry> }
  | { kind: 'contact'; item?: Contact; preset?: Partial<Contact> }
  | { kind: 'case'; item?: Case };

export type EditorKind = EditorRequest['kind'];

const EditorContext = createContext<(r: EditorRequest) => void>(() => undefined);
export const useEditor = () => useContext(EditorContext);

export function EditorProvider({ children }: { children: React.ReactNode }) {
  const [req, setReq] = useState<EditorRequest | null>(null);
  const open = useCallback((r: EditorRequest) => setReq(r), []);
  const close = () => setReq(null);
  return (
    <EditorContext.Provider value={open}>
      {children}
      {req?.kind === 'date' && <DateForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'task' && <TaskForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'communication' && <CommForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'question' && <QuestionForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'document' && <DocumentForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'cost' && <CostForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'journal' && <JournalForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'contact' && <ContactForm item={req.item} preset={req.preset} onClose={close} />}
      {req?.kind === 'case' && <CaseForm item={req.item} onClose={close} />}
    </EditorContext.Provider>
  );
}

// ---------------- shared helpers ----------------

type Errors = Record<string, string>;

function useDeleteAction(key: CollectionKey, item: { id: string } | undefined, noun: string, onClose: () => void, allowUndo = true) {
  const { remove, dispatch } = useStore();
  const confirm = useConfirm();
  const toast = useToast();
  if (!item) return null;
  return (
    <Button
      variant="ghost"
      icon={Trash2}
      className="text-danger"
      onClick={async () => {
        const ok = await confirm({
          title: `Delete this ${noun}?`,
          body: allowUndo ? 'You can undo this right after.' : 'This cannot be undone. Any attached file will be removed from this device.',
          confirmLabel: 'Delete',
          danger: true,
        });
        if (!ok) return;
        remove(key, item.id);
        onClose();
        toast({
          tone: 'info',
          message: `${noun[0].toUpperCase()}${noun.slice(1)} deleted`,
          action: allowUndo ? { label: 'Undo', onClick: () => dispatch({ type: 'add', key, item: item as any }) } : undefined,
        });
      }}
    >
      Delete
    </Button>
  );
}

function dateError(v: string, required = true): string | undefined {
  if (!v) return required ? 'Please choose a date.' : undefined;
  return isValidISODate(v) ? undefined : 'Please enter a valid date.';
}

function useSaver<K extends CollectionKey>(key: K, item: { id: string } | undefined, noun: string, onClose: () => void) {
  const { add, update } = useStore();
  const toast = useToast();
  return (values: any) => {
    if (item) {
      update(key, item.id, values);
      toast({ tone: 'success', message: `${noun} updated` });
    } else {
      add(key, values);
      toast({ tone: 'success', message: `${noun} added` });
    }
    onClose();
  };
}

// ---------------- Date ----------------

function DateForm({ item, preset, onClose }: { item?: CaseDate; preset?: Partial<CaseDate>; onClose: () => void }) {
  const [v, setV] = useState({
    title: item?.title ?? preset?.title ?? '',
    kind: item?.kind ?? preset?.kind ?? 'hearing',
    date: item?.date ?? preset?.date ?? '',
    time: item?.time ?? preset?.time ?? '',
    location: item?.location ?? preset?.location ?? '',
    notes: item?.notes ?? preset?.notes ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('dates', item, 'Date', onClose);
  const del = useDeleteAction('dates', item, 'date', onClose);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  return (
    <FormModal
      title={item ? 'Edit date' : 'Add a date or deadline'}
      onClose={onClose}
      extraActions={del}
      onSubmit={() => {
        const err: Errors = {};
        if (!v.title.trim()) err.title = 'Please describe what this date is for.';
        const de = dateError(v.date);
        if (de) err.date = de;
        setErrors(err);
        if (Object.keys(err).length) return;
        save({ ...v, title: v.title.trim() });
      }}
    >
      <Field label="What is it?" required error={errors.title} hint='For example "Custody hearing" or "Reply to motion due"'>
        {(id) => <TextInput id={id} value={v.title} onChange={set('title')} />}
      </Field>
      <Field label="Type">
        {(id) => (
          <Select id={id} value={v.kind} onChange={set('kind')}>
            {Object.entries(DATE_KIND_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Date" required error={errors.date}>
          {(id) => <TextInput id={id} type="date" value={v.date} onChange={set('date')} />}
        </Field>
        <Field label="Time" hint="Optional">
          {(id) => <TextInput id={id} type="time" value={v.time} onChange={set('time')} />}
        </Field>
      </div>
      <Field label="Where" hint="Courtroom, address, or video link">
        {(id) => <TextInput id={id} value={v.location} onChange={set('location')} />}
      </Field>
      <Field label="Notes" hint="What to bring, what to prepare, who will be there">
        {(id) => <TextArea id={id} rows={3} value={v.notes} onChange={set('notes')} />}
      </Field>
    </FormModal>
  );
}

// ---------------- Task ----------------

function TaskForm({ item, preset, onClose }: { item?: Task; preset?: Partial<Task>; onClose: () => void }) {
  const [v, setV] = useState({
    title: item?.title ?? preset?.title ?? '',
    owner: item?.owner ?? preset?.owner ?? 'me',
    dueDate: item?.dueDate ?? preset?.dueDate ?? '',
    notes: item?.notes ?? preset?.notes ?? '',
    done: item?.done ?? false,
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('tasks', item, 'To-do', onClose);
  const del = useDeleteAction('tasks', item, 'to-do', onClose);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  const lawyer = v.owner === 'lawyer';
  return (
    <FormModal
      title={item ? 'Edit to-do' : lawyer ? 'Track something your lawyer will do' : 'Add a to-do'}
      onClose={onClose}
      extraActions={del}
      onSubmit={() => {
        const err: Errors = {};
        if (!v.title.trim()) err.title = 'Please describe the to-do.';
        const de = dateError(v.dueDate, false);
        if (de) err.dueDate = de;
        setErrors(err);
        if (Object.keys(err).length) return;
        save({
          ...v,
          title: v.title.trim(),
          completedAt: v.done ? item?.completedAt ?? new Date().toISOString() : undefined,
        });
      }}
    >
      <Field
        label={lawyer ? 'What did they say they would do?' : 'What needs to be done?'}
        required
        error={errors.title}
        hint={lawyer ? 'For example "Send me the draft agreement"' : 'For example "Gather last 3 months of pay stubs"'}
      >
        {(id) => <TextInput id={id} value={v.title} onChange={set('title')} />}
      </Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Who is doing it?">
          {(id) => (
            <Select id={id} value={v.owner} onChange={set('owner')}>
              {Object.entries(OWNER_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={lawyer ? 'Expected by' : 'Due date'} hint="Optional" error={errors.dueDate}>
          {(id) => <TextInput id={id} type="date" value={v.dueDate} onChange={set('dueDate')} />}
        </Field>
      </div>
      <Field label="Notes">{(id) => <TextArea id={id} rows={3} value={v.notes} onChange={set('notes')} />}</Field>
      {item && <Checkbox label="Done" checked={v.done} onChange={(done) => setV({ ...v, done })} />}
    </FormModal>
  );
}

// ---------------- Communication ----------------

function CommForm({ item, preset, onClose }: { item?: Communication; preset?: Partial<Communication>; onClose: () => void }) {
  const { data, activeCase, add } = useStore();
  const toast = useToast();
  const contacts = data.contacts.filter((c) => c.caseId === activeCase?.id);
  const defaultContact = item?.contactId ?? preset?.contactId ?? contacts.find((c) => c.role === 'my_lawyer')?.id ?? '';
  const [v, setV] = useState({
    date: item?.date ?? preset?.date ?? todayISO(),
    method: item?.method ?? preset?.method ?? 'call',
    contactId: defaultContact,
    initiatedBy: item?.initiatedBy ?? preset?.initiatedBy ?? 'me',
    summary: item?.summary ?? preset?.summary ?? '',
    minutes: item?.minutes !== undefined ? String(item.minutes) : '',
  });
  const [promises, setPromises] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('communications', item, 'Contact log', onClose);
  const del = useDeleteAction('communications', item, 'contact log entry', onClose);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  return (
    <FormModal
      title={item ? 'Edit contact log' : 'Log a call, email, or meeting'}
      onClose={onClose}
      extraActions={del}
      wide
      onSubmit={() => {
        const err: Errors = {};
        if (!v.summary.trim()) err.summary = 'Write a short summary of what was discussed.';
        const de = dateError(v.date);
        if (de) err.date = de;
        const mins = v.minutes.trim() ? Number(v.minutes) : undefined;
        if (mins !== undefined && (!Number.isFinite(mins) || mins < 0)) err.minutes = 'Enter minutes as a number.';
        setErrors(err);
        if (Object.keys(err).length) return;
        const lines = promises
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean);
        for (const title of lines) add('tasks', { title, owner: 'lawyer', dueDate: '', notes: `From ${COMM_METHOD_LABELS[v.method as keyof typeof COMM_METHOD_LABELS].toLowerCase()} on ${v.date}`, done: false });
        save({ ...v, summary: v.summary.trim(), minutes: mins });
        if (lines.length) toast({ tone: 'success', message: `Tracking ${lines.length} follow-up${lines.length > 1 ? 's' : ''} from your lawyer` });
      }}
    >
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Date" required error={errors.date}>
          {(id) => <TextInput id={id} type="date" value={v.date} onChange={set('date')} />}
        </Field>
        <Field label="How">
          {(id) => (
            <Select id={id} value={v.method} onChange={set('method')}>
              {Object.entries(COMM_METHOD_LABELS).map(([k, l]) => (
                <option key={k} value={k}>
                  {l}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="With">
          {(id) => (
            <Select id={id} value={v.contactId} onChange={set('contactId')}>
              <option value="">{contacts.length ? 'Not specified' : 'My lawyer (add details later)'}</option>
              {contacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Who reached out?">
          {(id) => (
            <Select id={id} value={v.initiatedBy} onChange={set('initiatedBy')}>
              <option value="me">I did</option>
              <option value="them">They did</option>
            </Select>
          )}
        </Field>
      </div>
      <Field label="What was discussed?" required error={errors.summary} hint="Decisions made, advice given, anything you want to remember.">
        {(id) => <TextArea id={id} rows={5} value={v.summary} onChange={set('summary')} />}
      </Field>
      {!item && (
        <Field label="Did they promise to do anything?" hint="One per line. Each becomes a follow-up under “Waiting on my lawyer”.">
          {(id) => <TextArea id={id} rows={2} value={promises} onChange={(e) => setPromises(e.target.value)} placeholder="Send revised agreement" />}
        </Field>
      )}
      <Field label="Length (minutes)" hint="Optional — useful when checking bills" error={errors.minutes}>
        {(id) => <TextInput id={id} inputMode="numeric" value={v.minutes} onChange={set('minutes')} className="max-w-[10rem]" />}
      </Field>
    </FormModal>
  );
}

// ---------------- Question ----------------

function QuestionForm({ item, preset, onClose }: { item?: Question; preset?: Partial<Question>; onClose: () => void }) {
  const [v, setV] = useState({
    text: item?.text ?? preset?.text ?? '',
    answered: item?.answered ?? false,
    answer: item?.answer ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('questions', item, 'Question', onClose);
  const del = useDeleteAction('questions', item, 'question', onClose);
  return (
    <FormModal
      title={item ? 'Edit question' : 'Add a question'}
      onClose={onClose}
      extraActions={del}
      onSubmit={() => {
        if (!v.text.trim()) {
          setErrors({ text: 'Please write your question.' });
          return;
        }
        const answered = v.answered || !!v.answer.trim();
        save({
          text: v.text.trim(),
          answer: v.answer.trim(),
          answered,
          answeredOn: answered ? item?.answeredOn ?? todayISO() : undefined,
        });
      }}
    >
      <Field label="Your question" required error={errors.text} hint="Write it the way you'd ask it. Nothing is too small to ask.">
        {(id) => <TextArea id={id} rows={3} value={v.text} onChange={(e) => setV({ ...v, text: e.target.value })} />}
      </Field>
      {item && (
        <>
          <Field label="Answer" hint="Write down the answer so you don't have to ask again.">
            {(id) => <TextArea id={id} rows={4} value={v.answer} onChange={(e) => setV({ ...v, answer: e.target.value })} />}
          </Field>
          <Checkbox label="This question has been answered" checked={v.answered} onChange={(answered) => setV({ ...v, answered })} />
        </>
      )}
    </FormModal>
  );
}

// ---------------- Document ----------------

function DocumentForm({ item, preset, onClose }: { item?: CaseDocument; preset?: Partial<CaseDocument>; onClose: () => void }) {
  const { add, update } = useStore();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [v, setV] = useState({
    title: item?.title ?? preset?.title ?? '',
    category: item?.category ?? preset?.category ?? 'Other',
    date: item?.date ?? preset?.date ?? todayISO(),
    notes: item?.notes ?? preset?.notes ?? '',
    sharedWithLawyer: item?.sharedWithLawyer ?? false,
  });
  const [errors, setErrors] = useState<Errors>({});
  const del = useDeleteAction('documents', item, 'document', onClose, false);

  const pick = (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_FILE_BYTES) {
      setErrors({ file: `That file is ${formatBytes(f.size)}. The limit is ${formatBytes(MAX_FILE_BYTES)}.` });
      return;
    }
    setErrors({});
    setFile(f);
    if (!v.title.trim()) setV((p) => ({ ...p, title: f.name.replace(/\.[^.]+$/, '') }));
  };

  return (
    <FormModal
      title={item ? 'Edit document' : 'Add a document'}
      onClose={onClose}
      extraActions={del}
      submitLabel={busy ? 'Saving…' : 'Save'}
      onSubmit={async () => {
        if (busy) return;
        const err: Errors = {};
        if (!v.title.trim()) err.title = 'Please give the document a name.';
        const de = dateError(v.date, false);
        if (de) err.date = de;
        setErrors(err);
        if (Object.keys(err).length) return;
        const fileMeta = file ? { fileName: file.name, fileType: file.type || 'application/octet-stream', fileSize: file.size } : {};
        const values = { ...v, title: v.title.trim(), ...fileMeta };
        setBusy(true);
        try {
          if (item) {
            if (file) await fileStore.put(item.id, file);
            update('documents', item.id, values);
            toast({ tone: 'success', message: 'Document updated' });
          } else {
            const created = add('documents', values as any);
            if (file) {
              try {
                await fileStore.put(created.id, file);
              } catch (e) {
                update('documents', created.id, { fileName: undefined, fileType: undefined, fileSize: undefined });
                throw e;
              }
            }
            toast({ tone: 'success', message: 'Document saved' });
          }
          onClose();
        } catch (e) {
          toast({ tone: 'error', message: `The file could not be saved: ${(e as Error).message}` });
        } finally {
          setBusy(false);
        }
      }}
    >
      <div
        className="rounded-xl border-2 border-dashed border-line bg-paper/60 p-5 text-center"
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          pick(e.dataTransfer.files?.[0]);
        }}
      >
        <input ref={inputRef} type="file" className="hidden" aria-label="Choose file" onChange={(e) => pick(e.target.files?.[0])} />
        {file || item?.fileName ? (
          <div className="flex items-center justify-center gap-2 text-sm">
            <Paperclip size={16} aria-hidden />
            <span className="font-medium">{file?.name ?? item?.fileName}</span>
            <span className="text-muted">{formatBytes(file?.size ?? item?.fileSize)}</span>
          </div>
        ) : (
          <p className="text-sm text-muted">Drag a file here, or choose one. PDFs, photos, Word files — anything up to 25 MB.</p>
        )}
        <Button size="sm" className="mt-3" icon={Upload} onClick={() => inputRef.current?.click()}>
          {file || item?.fileName ? 'Replace file' : 'Choose file'}
        </Button>
        {errors.file && <p className="mt-2 text-sm text-danger">{errors.file}</p>}
        <p className="mt-2 text-xs text-muted">Files stay on this device. You can also add a document without a file, as a reminder of something you have on paper.</p>
      </div>
      <Field label="Name" required error={errors.title}>
        {(id) => <TextInput id={id} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />}
      </Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Kind of document">
          {(id) => (
            <Select id={id} value={v.category} onChange={(e) => setV({ ...v, category: e.target.value as any })}>
              {DOC_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Date on document" error={errors.date}>
          {(id) => <TextInput id={id} type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />}
        </Field>
      </div>
      <Field label="Notes" hint="Why it matters, where the original is">
        {(id) => <TextArea id={id} rows={3} value={v.notes} onChange={(e) => setV({ ...v, notes: e.target.value })} />}
      </Field>
      <Checkbox label="I have given this to my lawyer" checked={v.sharedWithLawyer} onChange={(sharedWithLawyer) => setV({ ...v, sharedWithLawyer })} />
    </FormModal>
  );
}

// ---------------- Cost ----------------

function CostForm({ item, preset, onClose }: { item?: Cost; preset?: Partial<Cost>; onClose: () => void }) {
  const [v, setV] = useState({
    kind: item?.kind ?? preset?.kind ?? 'charge',
    description: item?.description ?? preset?.description ?? '',
    amount: item ? String(item.amount) : '',
    date: item?.date ?? preset?.date ?? todayISO(),
    category: item?.category ?? preset?.category ?? 'Lawyer fees',
    questioned: item?.questioned ?? false,
    notes: item?.notes ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('costs', item, 'Cost', onClose);
  const del = useDeleteAction('costs', item, 'cost', onClose);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  return (
    <FormModal
      title={item ? 'Edit cost' : v.kind === 'payment' ? 'Record a payment' : 'Add a bill or charge'}
      onClose={onClose}
      extraActions={del}
      onSubmit={() => {
        const err: Errors = {};
        if (!v.description.trim()) err.description = 'Please describe this cost.';
        const amount = Number(v.amount.replace(/[$,\s]/g, ''));
        if (!v.amount.trim() || !Number.isFinite(amount) || amount <= 0) err.amount = 'Enter an amount greater than zero.';
        const de = dateError(v.date);
        if (de) err.date = de;
        setErrors(err);
        if (Object.keys(err).length) return;
        save({ ...v, description: v.description.trim(), amount: Math.round(amount * 100) / 100 });
      }}
    >
      <Field label="Is this a bill or a payment?">
        {(id) => (
          <Select id={id} value={v.kind} onChange={set('kind')}>
            <option value="charge">A bill or charge I received</option>
            <option value="payment">A payment I made</option>
          </Select>
        )}
      </Field>
      <Field label="Description" required error={errors.description} hint='For example "March invoice" or "Court filing fee"'>
        {(id) => <TextInput id={id} value={v.description} onChange={set('description')} />}
      </Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Amount ($)" required error={errors.amount}>
          {(id) => <TextInput id={id} inputMode="decimal" value={v.amount} onChange={set('amount')} placeholder="0.00" />}
        </Field>
        <Field label="Date" required error={errors.date}>
          {(id) => <TextInput id={id} type="date" value={v.date} onChange={set('date')} />}
        </Field>
      </div>
      <Field label="Category">
        {(id) => (
          <Select id={id} value={v.category} onChange={set('category')}>
            {COST_CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Notes">{(id) => <TextArea id={id} rows={2} value={v.notes} onChange={set('notes')} />}</Field>
      {v.kind === 'charge' && (
        <Checkbox
          label="I have a question about this charge"
          hint="Flagged charges are added to your meeting prep so you remember to ask."
          checked={v.questioned}
          onChange={(questioned) => setV({ ...v, questioned })}
        />
      )}
    </FormModal>
  );
}

// ---------------- Journal ----------------

function JournalForm({ item, preset, onClose }: { item?: JournalEntry; preset?: Partial<JournalEntry>; onClose: () => void }) {
  const [v, setV] = useState({
    date: item?.date ?? preset?.date ?? todayISO(),
    title: item?.title ?? preset?.title ?? '',
    body: item?.body ?? preset?.body ?? '',
    important: item?.important ?? false,
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('journal', item, 'Note', onClose);
  const del = useDeleteAction('journal', item, 'note', onClose);
  return (
    <FormModal
      title={item ? 'Edit note' : 'Write down what happened'}
      onClose={onClose}
      extraActions={del}
      wide
      onSubmit={() => {
        const err: Errors = {};
        if (!v.title.trim()) err.title = 'Add a short headline.';
        const de = dateError(v.date);
        if (de) err.date = de;
        setErrors(err);
        if (Object.keys(err).length) return;
        save({ ...v, title: v.title.trim() });
      }}
    >
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-[1fr_auto]">
        <Field label="Headline" required error={errors.title} hint='For example "Missed pickup at school"'>
          {(id) => <TextInput id={id} value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} />}
        </Field>
        <Field label="When it happened" required error={errors.date}>
          {(id) => <TextInput id={id} type="date" value={v.date} onChange={(e) => setV({ ...v, date: e.target.value })} />}
        </Field>
      </div>
      <Field label="What happened" hint="Stick to facts: who, what, where, and anyone who saw it. Write it soon while it's fresh.">
        {(id) => <TextArea id={id} rows={7} value={v.body} onChange={(e) => setV({ ...v, body: e.target.value })} />}
      </Field>
      <Checkbox label="Mark as important" checked={v.important} onChange={(important) => setV({ ...v, important })} />
    </FormModal>
  );
}

// ---------------- Contact ----------------

function ContactForm({ item, preset, onClose }: { item?: Contact; preset?: Partial<Contact>; onClose: () => void }) {
  const [v, setV] = useState({
    name: item?.name ?? preset?.name ?? '',
    role: item?.role ?? preset?.role ?? 'my_lawyer',
    organization: item?.organization ?? preset?.organization ?? '',
    phone: item?.phone ?? preset?.phone ?? '',
    email: item?.email ?? preset?.email ?? '',
    notes: item?.notes ?? preset?.notes ?? '',
  });
  const [errors, setErrors] = useState<Errors>({});
  const save = useSaver('contacts', item, 'Contact', onClose);
  const del = useDeleteAction('contacts', item, 'contact', onClose);
  const set = (k: keyof typeof v) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  return (
    <FormModal
      title={item ? 'Edit contact' : v.role === 'my_lawyer' ? 'Add your lawyer' : 'Add a contact'}
      onClose={onClose}
      extraActions={del}
      onSubmit={() => {
        const err: Errors = {};
        if (!v.name.trim()) err.name = 'Please enter a name.';
        if (v.email.trim() && !/^\S+@\S+\.\S+$/.test(v.email.trim())) err.email = 'That email address does not look right.';
        setErrors(err);
        if (Object.keys(err).length) return;
        save({ ...v, name: v.name.trim(), email: v.email.trim(), phone: v.phone.trim() });
      }}
    >
      <Field label="Name" required error={errors.name}>
        {(id) => <TextInput id={id} value={v.name} onChange={set('name')} autoComplete="off" />}
      </Field>
      <Field label="Role">
        {(id) => (
          <Select id={id} value={v.role} onChange={set('role')}>
            {Object.entries(CONTACT_ROLE_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Firm or organization">{(id) => <TextInput id={id} value={v.organization} onChange={set('organization')} />}</Field>
      <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
        <Field label="Phone">{(id) => <TextInput id={id} type="tel" value={v.phone} onChange={set('phone')} />}</Field>
        <Field label="Email" error={errors.email}>
          {(id) => <TextInput id={id} type="email" value={v.email} onChange={set('email')} />}
        </Field>
      </div>
      <Field label="Notes" hint="Office hours, best way to reach them, billing rate">
        {(id) => <TextArea id={id} rows={3} value={v.notes} onChange={set('notes')} />}
      </Field>
    </FormModal>
  );
}

// ---------------- Case ----------------

export function CaseFields({ v, setV, errors }: { v: CaseDraft; setV: (v: CaseDraft) => void; errors: Errors }) {
  const set = (k: keyof CaseDraft) => (e: React.ChangeEvent<any>) => setV({ ...v, [k]: e.target.value });
  return (
    <>
      <Field label="Give your case a name" required error={errors.name} hint='Something you will recognize, like "Custody — Smith"'>
        {(id) => <TextInput id={id} value={v.name} onChange={set('name')} />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Type of case">
          {(id) => (
            <Select id={id} value={v.caseType} onChange={set('caseType')}>
              <option value="">Choose…</option>
              {CASE_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label="Where is the case now?">
          {(id) => (
            <Select id={id} value={v.stage} onChange={set('stage')}>
              {STAGES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Representation">
        {(id) => (
          <Select id={id} value={v.representation} onChange={set('representation')}>
            {Object.entries(REPRESENTATION_LABELS).map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Court" hint="Optional">
          {(id) => <TextInput id={id} value={v.court} onChange={set('court')} />}
        </Field>
        <Field label="Case number" hint="Optional — it's on court papers">
          {(id) => <TextInput id={id} value={v.caseNumber} onChange={set('caseNumber')} />}
        </Field>
        <Field label="My role" hint='Optional — e.g. "Petitioner", "Defendant"'>
          {(id) => <TextInput id={id} value={v.myRole} onChange={set('myRole')} />}
        </Field>
        <Field label="Other party" hint="Optional">
          {(id) => <TextInput id={id} value={v.otherParty} onChange={set('otherParty')} />}
        </Field>
      </div>
      <Field label="What do you want to achieve?" hint="Optional — keeping your goal in view helps with decisions.">
        {(id) => <TextArea id={id} rows={2} value={v.goals} onChange={set('goals')} />}
      </Field>
      <Field label="Budget for legal costs ($)" hint="Optional — we'll show how much of it you've used." error={errors.budget}>
        {(id) => <TextInput id={id} inputMode="decimal" value={v.budget} onChange={set('budget')} className="max-w-[12rem]" />}
      </Field>
    </>
  );
}

export type CaseDraft = Omit<Case, 'id' | 'createdAt' | 'budget'> & { budget: string };

export function caseToDraft(c?: Case): CaseDraft {
  return {
    name: c?.name ?? '',
    caseType: c?.caseType ?? '',
    myRole: c?.myRole ?? '',
    court: c?.court ?? '',
    caseNumber: c?.caseNumber ?? '',
    otherParty: c?.otherParty ?? '',
    representation: c?.representation ?? 'lawyer',
    stage: c?.stage ?? 'starting',
    goals: c?.goals ?? '',
    budget: c?.budget !== undefined ? String(c.budget) : '',
  };
}

export function validateCase(v: CaseDraft): { errors: Errors; value?: Omit<Case, 'id' | 'createdAt'> } {
  const errors: Errors = {};
  if (!v.name.trim()) errors.name = 'Please name your case.';
  let budget: number | undefined;
  if (v.budget.trim()) {
    budget = Number(v.budget.replace(/[$,\s]/g, ''));
    if (!Number.isFinite(budget) || budget < 0) errors.budget = 'Enter a number, or leave it blank.';
  }
  if (Object.keys(errors).length) return { errors };
  return { errors, value: { ...v, name: v.name.trim(), budget } };
}

function CaseForm({ item, onClose }: { item?: Case; onClose: () => void }) {
  const { dispatch, createCase } = useStore();
  const toast = useToast();
  const [v, setV] = useState<CaseDraft>(caseToDraft(item));
  const [errors, setErrors] = useState<Errors>({});
  return (
    <FormModal
      title={item ? 'Case details' : 'Start a new case'}
      onClose={onClose}
      wide
      submitLabel={item ? 'Save' : 'Create case'}
      onSubmit={() => {
        const r = validateCase(v);
        setErrors(r.errors);
        if (!r.value) return;
        if (item) {
          dispatch({ type: 'updateCase', id: item.id, patch: r.value });
          toast({ tone: 'success', message: 'Case details saved' });
        } else {
          createCase(r.value);
          toast({ tone: 'success', message: 'New case created' });
        }
        onClose();
      }}
    >
      <CaseFields v={v} setV={setV} errors={errors} />
    </FormModal>
  );
}
