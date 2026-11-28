import React, { useState } from 'react';
import { NotebookPen, Plus, Star } from 'lucide-react';
import { useStore } from '../store';
import { forCase } from '../logic';
import { useEditor } from '../forms';
import { Button, Card, Checkbox, EmptyState, PageHeader } from '../ui';
import { formatDate } from '../utils';
import { useFocusFromRoute } from '../hooks';

export default function Journal() {
  const { data, activeCase } = useStore();
  const edit = useEditor();
  const [onlyImportant, setOnlyImportant] = useState(false);
  useFocusFromRoute();
  const all = forCase(data, 'journal', activeCase?.id ?? null).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const list = onlyImportant ? all.filter((j) => j.important) : all;

  return (
    <div>
      <PageHeader
        title="What happened"
        subtitle="A dated record of events in your own words. Notes written close to the time are much more reliable — and much more useful to your lawyer."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'journal' })}>
            Add note
          </Button>
        }
      />
      {all.length === 0 ? (
        <EmptyState
          icon={NotebookPen}
          title="Start your timeline"
          body="Begin with the event that started your case, then add things as they happen: incidents, conversations, missed payments, anything relevant."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'journal' })}>
              Write your first note
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-4">
            <Checkbox label="Only show important notes" checked={onlyImportant} onChange={setOnlyImportant} />
          </div>
          {list.length === 0 ? (
            <Card className="p-6 text-center text-muted">No notes are marked important yet.</Card>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-line pl-6">
              {list.map((j) => (
                <li key={j.id} className="relative">
                  <span className={`absolute -left-[31px] top-5 h-3 w-3 rounded-full border-2 border-paper ${j.important ? 'bg-warn' : 'bg-accent'}`} aria-hidden />
                  <Card id={`item-${j.id}`} className="transition-shadow">
                    <button className="block w-full p-4 text-left hover:bg-paper/40" onClick={() => edit({ kind: 'journal', item: j })}>
                      <p className="text-sm text-muted">{formatDate(j.date, { weekday: true })}</p>
                      <p className="mt-0.5 flex items-center gap-2 font-medium">
                        {j.title}
                        {j.important && <Star size={14} className="fill-warn text-warn" aria-label="Important" />}
                      </p>
                      {j.body && <p className="mt-1.5 whitespace-pre-wrap text-sm">{j.body}</p>}
                    </button>
                  </Card>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </div>
  );
}
