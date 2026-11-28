import React, { useState } from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { useStore } from '../store';
import { forCase } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, EmptyState, PageHeader, Segmented } from '../ui';
import { OWNER_LABELS } from '../labels';
import { formatDate, relativeDay, todayISO } from '../utils';
import { useFocusFromRoute } from '../hooks';
import type { Task } from '../types';

export default function Todos() {
  const { data, activeCase, update } = useStore();
  const edit = useEditor();
  const today = todayISO();
  const [tab, setTab] = useState<'open' | 'done'>('open');
  useFocusFromRoute();
  const all = forCase(data, 'tasks', activeCase?.id ?? null);
  const open = all.filter((t) => !t.done).sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'));
  const done = all.filter((t) => t.done).sort((a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? ''));
  const hasLawyer = activeCase?.representation === 'lawyer';

  const Row = ({ t }: { t: Task }) => (
    <div id={`item-${t.id}`} className="flex items-center gap-3 rounded-2xl p-4 transition-shadow">
      <input
        type="checkbox"
        aria-label={t.done ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
        className="h-5 w-5 shrink-0 accent-[var(--color-accent)]"
        checked={t.done}
        onChange={(e) => update('tasks', t.id, { done: e.target.checked, completedAt: e.target.checked ? new Date().toISOString() : undefined })}
      />
      <button className="min-w-0 flex-1 text-left" onClick={() => edit({ kind: 'task', item: t })}>
        <p className={`font-medium ${t.done ? 'text-muted line-through' : ''}`}>{t.title}</p>
        <p className="text-sm text-muted">
          {t.done
            ? `Done ${t.completedAt ? formatDate(t.completedAt.slice(0, 10)) : ''}`
            : t.dueDate
              ? <span className={t.dueDate < today ? 'text-danger' : ''}>Due {formatDate(t.dueDate)} · {relativeDay(t.dueDate, today)}</span>
              : 'No due date'}
        </p>
      </button>
      {t.owner !== 'me' && <Badge tone={t.owner === 'lawyer' ? 'accent' : 'neutral'}>{OWNER_LABELS[t.owner]}</Badge>}
    </div>
  );

  const mine = open.filter((t) => t.owner === 'me');
  const others = open.filter((t) => t.owner !== 'me');

  return (
    <div>
      <PageHeader
        title="To-dos"
        subtitle={hasLawyer ? 'What you need to do — and what you are waiting on your lawyer or others to do.' : 'Everything you need to get done for your case.'}
        actions={
          <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'task' })}>
            Add to-do
          </Button>
        }
      />
      {all.length === 0 ? (
        <EmptyState
          icon={ListChecks}
          title="Nothing on your list yet"
          body="Add things like gathering documents, filling out forms, or calling the court. You can also track things your lawyer said they would do."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'task' })}>
              Add a to-do
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5">
            <Segmented<'open' | 'done'>
              label="Show"
              value={tab}
              onChange={setTab}
              options={[
                { value: 'open', label: 'To do', count: open.length },
                { value: 'done', label: 'Done', count: done.length },
              ]}
            />
          </div>
          {tab === 'open' ? (
            open.length === 0 ? (
              <Card className="p-6 text-center text-muted">All caught up. Nice work.</Card>
            ) : (
              <div className="space-y-6">
                {mine.length > 0 && (
                  <section>
                    <h2 className="mb-2 text-sm font-semibold text-muted">For me</h2>
                    <Card className="divide-y divide-line">{mine.map((t) => <Row key={t.id} t={t} />)}</Card>
                  </section>
                )}
                {others.length > 0 && (
                  <section>
                    <h2 className="mb-2 text-sm font-semibold text-muted">Waiting on others</h2>
                    <Card className="divide-y divide-line">{others.map((t) => <Row key={t.id} t={t} />)}</Card>
                  </section>
                )}
              </div>
            )
          ) : done.length === 0 ? (
            <Card className="p-6 text-center text-muted">Completed to-dos will appear here.</Card>
          ) : (
            <Card className="divide-y divide-line">{done.map((t) => <Row key={t.id} t={t} />)}</Card>
          )}
        </>
      )}
    </div>
  );
}
