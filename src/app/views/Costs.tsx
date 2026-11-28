import React from 'react';
import { CircleDollarSign, Download, Flag, Plus } from 'lucide-react';
import { useStore } from '../store';
import { costTotals, forCase } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, EmptyState, PageHeader } from '../ui';
import { downloadBlob, formatDate, formatMoney, safeFileName, toCSV } from '../utils';
import { useFocusFromRoute } from '../hooks';

export default function Costs() {
  const { data, activeCase } = useStore();
  const edit = useEditor();
  useFocusFromRoute();
  if (!activeCase) return null;
  const all = forCase(data, 'costs', activeCase.id).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const t = costTotals(all);
  const byCat = new Map<string, number>();
  for (const c of all) if (c.kind === 'charge') byCat.set(c.category, (byCat.get(c.category) ?? 0) + c.amount);

  const exportCSV = () => {
    const rows: (string | number | boolean)[][] = [['Date', 'Type', 'Description', 'Category', 'Amount', 'Questioned', 'Notes']];
    for (const c of [...all].reverse()) rows.push([c.date, c.kind === 'charge' ? 'Bill' : 'Payment', c.description, c.category, c.amount.toFixed(2), c.questioned ? 'Yes' : '', c.notes]);
    downloadBlob(new Blob([toCSV(rows)], { type: 'text/csv' }), `${safeFileName(activeCase.name)}-costs.csv`);
  };

  return (
    <div>
      <PageHeader
        title="Costs"
        subtitle="Track bills and payments so you always know what you owe — and can ask about anything that doesn't look right."
        actions={
          <>
            {all.length > 0 && (
              <Button icon={Download} onClick={exportCSV}>
                Export spreadsheet
              </Button>
            )}
            <Button icon={Plus} onClick={() => edit({ kind: 'cost', preset: { kind: 'payment' } })}>
              Record payment
            </Button>
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'cost' })}>
              Add bill
            </Button>
          </>
        }
      />
      {all.length === 0 ? (
        <EmptyState
          icon={CircleDollarSign}
          title="No costs yet"
          body="Add each bill from your lawyer and each payment you make. Seeing the running total helps you budget and spot billing mistakes."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'cost' })}>
              Add a bill
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { l: 'Total billed', v: formatMoney(t.charged) },
              { l: 'Total paid', v: formatMoney(t.paid) },
              { l: t.balance >= 0 ? 'Still owed' : 'In credit', v: formatMoney(Math.abs(t.balance)), strong: true },
              activeCase.budget && t.charged > activeCase.budget
                ? { l: 'Over budget by', v: formatMoney(t.charged - activeCase.budget), danger: true }
                : { l: 'Budget left', v: activeCase.budget ? formatMoney(activeCase.budget - t.charged) : 'Not set' },
            ].map((x) => (
              <Card key={x.l} className="p-4">
                <p className="text-xs text-muted">{x.l}</p>
                <p className={`mt-1 font-serif text-xl font-semibold sm:text-2xl ${(x as any).danger ? 'text-danger' : x.strong && t.balance > 0 ? 'text-warn' : ''}`}>{x.v}</p>
              </Card>
            ))}
          </div>
          {!activeCase.budget && (
            <p className="text-sm text-muted">
              Tip:{' '}
              <button className="inline-link font-medium text-accent underline" onClick={() => edit({ kind: 'case', item: activeCase })}>
                set a budget
              </button>{' '}
              to see how much you've used.
            </p>
          )}
          {byCat.size > 1 && (
            <Card className="p-5">
              <p className="mb-3 text-sm font-semibold">Where the money goes</p>
              <div className="space-y-2">
                {[...byCat.entries()]
                  .sort((a, b) => b[1] - a[1])
                  .map(([cat, amt]) => (
                    <div key={cat} className="grid grid-cols-[6rem_1fr_5.5rem] items-center gap-2 sm:grid-cols-[9rem_1fr_6rem] sm:gap-3 text-sm">
                      <span className="truncate text-muted">{cat}</span>
                      <div className="h-2 overflow-hidden rounded-full bg-line">
                        <div className="h-full rounded-full bg-accent" style={{ width: `${(amt / t.charged) * 100}%` }} />
                      </div>
                      <span className="text-right font-medium">{formatMoney(amt)}</span>
                    </div>
                  ))}
              </div>
            </Card>
          )}
          <Card className="divide-y divide-line">
            {all.map((c) => (
              <button key={c.id} id={`item-${c.id}`} className="flex w-full items-center gap-3 rounded-2xl p-4 text-left transition-shadow hover:bg-paper/60" onClick={() => edit({ kind: 'cost', item: c })}>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-medium">
                    <span className="truncate">{c.description}</span>
                    {c.questioned && <Flag size={14} className="shrink-0 text-warn" aria-label="Flagged to ask about" />}
                  </p>
                  <p className="text-sm text-muted">
                    {formatDate(c.date)} · {c.category}
                  </p>
                </div>
                <span className="hidden sm:inline"><Badge tone={c.kind === 'payment' ? 'accent' : 'neutral'}>{c.kind === 'payment' ? 'Payment' : 'Bill'}</Badge></span>
                <span className={`shrink-0 text-right font-semibold sm:w-24 ${c.kind === 'payment' ? 'text-accent' : ''}`}>
                  {c.kind === 'payment' ? '−' : ''}
                  {formatMoney(c.amount)}
                </span>
              </button>
            ))}
          </Card>
        </div>
      )}
    </div>
  );
}
