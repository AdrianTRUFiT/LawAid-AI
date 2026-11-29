import React, { useRef, useState } from 'react';
import { Copy, Download, FileText, Pencil, Printer, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useStore, useToast } from '../store';
import { buildCaseSummary } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, Field, Modal, PageHeader, SectionTitle, TextInput, useConfirm } from '../ui';
import { REPRESENTATION_LABELS, stageLabel } from '../labels';
import { copyText, downloadBlob, formatDate, safeFileName } from '../utils';
import { exportBackup, readBackup } from '../backup';
import { fileStore } from '../fileStore';
import { navigate } from '../router';
import { useAccess } from '../access';

export default function Settings() {
  const { data, activeCase, dispatch } = useStore();
  const edit = useEditor();
  const toast = useToast();
  const confirm = useConfirm();
  const [name, setName] = useState(data.profile.name);
  const [busy, setBusy] = useState(false);
  const [summary, setSummary] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const doExport = async () => {
    setBusy(true);
    try {
      const { blob, filename, missing } = await exportBackup(data);
      downloadBlob(blob, filename);
      toast({ tone: 'success', message: missing ? `Backup downloaded (${missing} file${missing > 1 ? 's' : ''} could not be included)` : 'Backup downloaded' });
    } catch (e) {
      toast({ tone: 'error', message: `Backup failed: ${(e as Error).message}` });
    } finally {
      setBusy(false);
    }
  };

  const doImport = async (file: File | undefined) => {
    if (!file) return;
    if (fileRef.current) fileRef.current.value = '';
    setBusy(true);
    try {
      const { data: incoming, restoreFiles } = await readBackup(file);
      const ok = await confirm({
        title: 'Restore this backup?',
        body: `The backup has ${incoming.cases.length} case${incoming.cases.length > 1 ? 's' : ''}. Restoring replaces everything currently in LawAidAI on this device.`,
        confirmLabel: 'Replace and restore',
        danger: true,
      });
      if (!ok) return;
      await fileStore.clear();
      const n = await restoreFiles();
      dispatch({ type: 'replaceAll', data: incoming });
      toast({ tone: 'success', message: `Backup restored${n ? ` with ${n} file${n > 1 ? 's' : ''}` : ''}` });
      navigate('home');
    } catch (e) {
      toast({ tone: 'error', message: (e as Error).message });
    } finally {
      setBusy(false);
    }
  };

  const printText = (title: string, text: string) => {
    const w = window.open('', '_blank');
    if (!w) {
      toast({ tone: 'error', message: 'Your browser blocked the print window. Use Copy instead.' });
      return;
    }
    const esc = text.replace(/&/g, '&amp;').replace(/</g, '&lt;');
    w.document.write(
      `<!doctype html><title>${title.replace(/</g, '&lt;')}</title><pre style="white-space:pre-wrap;font:12pt/1.5 Georgia,serif;margin:2rem">${esc}</pre>`,
    );
    w.document.close();
    w.focus();
    w.print();
  };

  return (
    <div className="space-y-8">
      <PageHeader title="Settings & backup" subtitle="Manage your cases, your information, and your backups." />

      <section>
        <SectionTitle>About you</SectionTitle>
        <Card className="p-5">
          <form
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
            onSubmit={(e) => {
              e.preventDefault();
              dispatch({ type: 'setProfile', patch: { name: name.trim() } });
              toast({ tone: 'success', message: 'Name saved' });
            }}
          >
            <div className="flex-1">
              <Field label="Your name">{(id) => <TextInput id={id} value={name} onChange={(e) => setName(e.target.value)} />}</Field>
            </div>
            <Button type="submit" disabled={name.trim() === data.profile.name}>
              Save
            </Button>
          </form>
        </Card>
      </section>

      <section>
        <SectionTitle right={<Button size="sm" variant="ghost" onClick={() => edit({ kind: 'case' })}>+ New case</Button>}>Your cases</SectionTitle>
        <Card className="divide-y divide-line">
          {data.cases.map((c) => (
            <div key={c.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-medium">
                  <span className="truncate">{c.name}</span>
                  {c.id === activeCase?.id && <Badge tone="accent">Open now</Badge>}
                </p>
                <p className="text-sm text-muted">
                  {[c.caseType, stageLabel(c.stage), REPRESENTATION_LABELS[c.representation], c.caseNumber && `No. ${c.caseNumber}`].filter(Boolean).join(' · ')}
                </p>
                <p className="text-xs text-muted">Started in LawAidAI {formatDate(c.createdAt.slice(0, 10))}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.id !== activeCase?.id && (
                  <Button size="sm" onClick={() => dispatch({ type: 'setActiveCase', id: c.id })}>
                    Open
                  </Button>
                )}
                <Button size="sm" icon={Pencil} onClick={() => edit({ kind: 'case', item: c })}>
                  Edit
                </Button>
                <Button size="sm" icon={FileText} onClick={() => setSummary(buildCaseSummary(data, c.id))}>
                  Summary
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  className="text-danger"
                  onClick={async () => {
                    const ok = await confirm({
                      title: `Delete “${c.name}”?`,
                      body: 'This permanently deletes the case and everything in it — dates, notes, documents and costs. Consider downloading a backup first.',
                      confirmLabel: 'Delete case',
                      danger: true,
                    });
                    if (!ok) return;
                    for (const d of data.documents.filter((x) => x.caseId === c.id)) await fileStore.remove(d.id).catch(() => undefined);
                    dispatch({ type: 'deleteCase', id: c.id });
                    toast({ tone: 'info', message: 'Case deleted' });
                  }}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </Card>
        <p className="mt-2 text-sm text-muted">A case summary is a handy one-page overview to give a new lawyer, or to bring to court.</p>
      </section>

      <PurchasePanel />

      <section>
        <SectionTitle>Backup</SectionTitle>
        <Card className="space-y-4 p-5">
          <div className="flex gap-3 text-sm">
            <ShieldCheck size={20} className="mt-0.5 shrink-0 text-accent" aria-hidden />
            <p className="text-muted">
              Everything you enter is stored <strong className="text-ink">only in this browser on this device</strong>. Nothing is sent to us. If you clear your browser data
              or lose this device, your information is gone — so download a backup regularly and keep it somewhere safe.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" icon={Download} disabled={busy} onClick={doExport}>
              {busy ? 'Working…' : 'Download backup'}
            </Button>
            <Button icon={Upload} disabled={busy} onClick={() => fileRef.current?.click()}>
              Restore from backup
            </Button>
            <input ref={fileRef} type="file" accept=".zip,.json,application/zip,application/json" className="hidden" aria-label="Backup file" onChange={(e) => doImport(e.target.files?.[0])} />
          </div>
        </Card>
      </section>

      <section>
        <SectionTitle>Danger zone</SectionTitle>
        <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted">Erase all cases and files from this device. Use this if you are giving the device to someone else.</p>
          <Button
            variant="danger"
            icon={Trash2}
            onClick={async () => {
              const ok = await confirm({
                title: 'Erase everything?',
                body: 'All cases, notes, documents and files will be permanently removed from this device. This cannot be undone.',
                confirmLabel: 'Erase everything',
                danger: true,
              });
              if (!ok) return;
              await fileStore.clear().catch(() => undefined);
              dispatch({ type: 'reset' });
              navigate('home');
            }}
          >
            Erase all data
          </Button>
        </Card>
      </section>

      <section>
        <SectionTitle>Important</SectionTitle>
        <Card className="p-5 text-sm text-muted">
          LawAid AI is an organizing and wellness tool. It is not a law firm, does not provide legal advice, and using it does not create a lawyer–client relationship. It is not
          therapy or medical care. Legal rules and deadlines differ by location; always confirm with your lawyer or the court.{' '}
          <a href="#/privacy" className="font-medium text-accent underline">
            Privacy & terms
          </a>
        </Card>
      </section>

      {summary !== null && (
        <Modal
          title="Case summary"
          wide
          onClose={() => setSummary(null)}
          footer={
            <>
              <Button icon={Copy} onClick={async () => toast((await copyText(summary)) ? { tone: 'success', message: 'Summary copied' } : { tone: 'error', message: 'Could not copy' })}>
                Copy
              </Button>
              <Button
                icon={Download}
                onClick={() => downloadBlob(new Blob([summary], { type: 'text/plain' }), `${safeFileName(summary.split('\n')[0].replace('CASE SUMMARY — ', ''))}-summary.txt`)}
              >
                Download
              </Button>
              <Button variant="primary" icon={Printer} onClick={() => printText('Case summary', summary)}>
                Print
              </Button>
            </>
          }
        >
          <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{summary}</pre>
        </Modal>
      )}
    </div>
  );
}

function PurchasePanel() {
  const { pass } = useAccess();
  const toast = useToast();
  const [show, setShow] = useState(false);
  if (!pass) return null;
  return (
    <section>
      <SectionTitle>Your purchase</SectionTitle>
      <Card className="space-y-3 p-5 text-sm">
        <p>
          <span className="text-muted">Status: </span>
          <strong>Lifetime access — paid</strong>
          {pass.email && <span className="text-muted"> · {pass.email}</span>}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted">Access code:</span>
          <code className="rounded bg-paper px-2 py-1 font-mono text-base tracking-widest">{show ? pass.code : '••••-••••-' + pass.code.slice(-4)}</code>
          <Button size="sm" variant="ghost" onClick={() => setShow(!show)}>
            {show ? 'Hide' : 'Show'}
          </Button>
          <Button size="sm" icon={Copy} onClick={async () => toast((await copyText(pass.code)) ? { tone: 'success', message: 'Access code copied' } : { tone: 'error', message: 'Could not copy' })}>
            Copy
          </Button>
        </div>
        <p className="text-muted">
          To use LawAid AI on another phone, tablet or computer, open it there, choose <strong className="text-ink">Restore purchase</strong>, and enter your email and this code. Your case
          information doesn't sync between devices — move it with Download backup / Restore from backup below.
        </p>
      </Card>
    </section>
  );
}
