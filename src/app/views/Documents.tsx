import React, { useState } from 'react';
import { Download, Eye, FileText, Paperclip, Plus, Search } from 'lucide-react';
import { useStore, useToast } from '../store';
import { forCase } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, Select } from '../ui';
import { DOC_CATEGORIES, CaseDocument } from '../types';
import { downloadBlob, formatBytes, formatDate } from '../utils';
import { fileStore } from '../fileStore';
import { useFocusFromRoute } from '../hooks';

export default function Documents() {
  const { data, activeCase } = useStore();
  const edit = useEditor();
  const toast = useToast();
  const [cat, setCat] = useState('');
  const [q, setQ] = useState('');
  useFocusFromRoute();
  const all = forCase(data, 'documents', activeCase?.id ?? null).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.createdAt.localeCompare(a.createdAt));
  const ql = q.trim().toLowerCase();
  const list = all.filter(
    (d) => (!cat || d.category === cat) && (!ql || [d.title, d.notes, d.fileName].some((x) => x?.toLowerCase().includes(ql))),
  );
  const notShared = all.filter((d) => !d.sharedWithLawyer).length;

  const getFile = async (d: CaseDocument) => {
    try {
      const blob = await fileStore.get(d.id);
      if (!blob) {
        toast({ tone: 'error', message: 'The file for this document is not on this device.' });
        return null;
      }
      return blob;
    } catch (e) {
      toast({ tone: 'error', message: (e as Error).message });
      return null;
    }
  };

  const view = async (d: CaseDocument) => {
    // Open the tab synchronously so pop-up blockers allow it.
    const w = window.open('', '_blank');
    const blob = await getFile(d);
    if (!blob) {
      w?.close();
      return;
    }
    const url = URL.createObjectURL(blob);
    if (w) w.location.href = url;
    else downloadBlob(blob, d.fileName ?? d.title);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const download = async (d: CaseDocument) => {
    const blob = await getFile(d);
    if (blob) downloadBlob(blob, d.fileName ?? d.title);
  };

  return (
    <div>
      <PageHeader
        title="Documents"
        subtitle="Keep court papers, letters, evidence, and receipts together. Mark what you've given your lawyer so nothing gets lost."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'document' })}>
            Add document
          </Button>
        }
      />
      {all.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No documents yet"
          body="Start with anything you've received from the court or the other side, plus anything that supports your side of the story."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'document' })}>
              Add a document
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4 flex flex-col gap-2 sm:flex-row">
            <label className="relative flex-1">
              <span className="sr-only">Filter documents</span>
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" aria-hidden />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Filter by name or note"
                className="w-full rounded-lg border border-line bg-white py-2 pl-9 pr-3 text-[15px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              />
            </label>
            <Select aria-label="Kind of document" value={cat} onChange={(e) => setCat(e.target.value)} className="sm:w-56">
              <option value="">All kinds</option>
              {DOC_CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </div>
          {notShared > 0 && activeCase?.representation === 'lawyer' && (
            <p className="mb-4 text-sm text-muted">
              {notShared} document{notShared > 1 ? 's' : ''} not yet marked as given to your lawyer.
            </p>
          )}
          {list.length === 0 ? (
            <Card className="p-6 text-center text-muted">No documents match.</Card>
          ) : (
            <Card className="divide-y divide-line">
              {list.map((d) => (
                <div key={d.id} id={`item-${d.id}`} className="flex items-center gap-3 rounded-2xl p-4 transition-shadow">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-paper text-muted">
                    {d.fileName ? <Paperclip size={18} aria-hidden /> : <FileText size={18} aria-hidden />}
                  </div>
                  <button className="min-w-0 flex-1 text-left" onClick={() => edit({ kind: 'document', item: d })}>
                    <p className="truncate font-medium">{d.title}</p>
                    <p className="flex flex-wrap gap-x-2 text-sm text-muted">
                      <span>{d.category}</span>
                      {d.date && <span>· {formatDate(d.date)}</span>}
                      {d.fileSize !== undefined && <span>· {formatBytes(d.fileSize)}</span>}
                      {!d.fileName && <span>· no file attached</span>}
                    </p>
                  </button>
                  {d.sharedWithLawyer && (
                    <span className="hidden sm:inline">
                      <Badge tone="accent">Given to lawyer</Badge>
                    </span>
                  )}
                  {d.fileName && (
                    <>
                      <IconButton label={`Open ${d.title}`} icon={Eye} onClick={() => view(d)} />
                      <IconButton label={`Download ${d.title}`} icon={Download} onClick={() => download(d)} />
                    </>
                  )}
                </div>
              ))}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
