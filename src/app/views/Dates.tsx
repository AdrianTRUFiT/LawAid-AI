import React, { useState } from 'react';
import { CalendarDays, CalendarPlus, Clock, Download, MapPin, Plus } from 'lucide-react';
import { useStore, useToast } from '../store';
import { forCase } from '../logic';
import { useEditor } from '../forms';
import { Badge, Button, Card, EmptyState, IconButton, PageHeader, Segmented } from '../ui';
import { DATE_KIND_LABELS } from '../labels';
import { addDaysISO, buildICS, downloadBlob, formatTime, parseISODate, relativeDay, safeFileName, todayISO } from '../utils';
import { useFocusFromRoute } from '../hooks';
import { useLocation } from '../router';
import type { CaseDate } from '../types';

export default function Dates() {
  const { data, activeCase } = useStore();
  const edit = useEditor();
  const toast = useToast();
  const today = todayISO();
  const all = forCase(data, 'dates', activeCase?.id ?? null);
  const upcoming = all.filter((d) => d.date >= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const past = all.filter((d) => d.date < today).sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time));
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming');
  useFocusFromRoute();
  // If the focused item is in the past, show that tab.
  const focus = useLocation().params.get('focus');
  const list = tab === 'upcoming' && !(focus && past.some((p) => p.id === focus)) ? upcoming : past;
  const showingPast = list === past;

  const exportICS = (items: CaseDate[], name: string) => {
    downloadBlob(new Blob([buildICS(items)], { type: 'text/calendar' }), `${safeFileName(name)}.ics`);
    toast({ tone: 'success', message: 'Calendar file downloaded — open it to add to your calendar' });
  };

  const groups = new Map<string, CaseDate[]>();
  for (const d of list) {
    const key = parseISODate(d.date).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    groups.set(key, [...(groups.get(key) ?? []), d]);
  }

  return (
    <div>
      <PageHeader
        title="Dates & deadlines"
        subtitle="Every hearing, deadline, and meeting in one place. Add them to your phone's calendar so you get reminders."
        actions={
          <>
            {upcoming.length > 0 && (
              <Button icon={CalendarPlus} onClick={() => exportICS(upcoming, `${activeCase?.name ?? 'case'} dates`)}>
                Add all to my calendar
              </Button>
            )}
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'date' })}>
              Add date
            </Button>
          </>
        }
      />

      {all.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="No dates yet"
          body="Add court hearings, filing deadlines, and meetings with your lawyer. Missing a court date can seriously hurt your case, so it's worth getting these down first."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'date' })}>
              Add your first date
            </Button>
          }
        />
      ) : (
        <>
          <div className="mb-5">
            <Segmented<'upcoming' | 'past'>
              label="Show"
              value={showingPast ? 'past' : 'upcoming'}
              onChange={(v) => {
                setTab(v);
                if (focus) window.history.replaceState(null, '', '#/dates');
              }}
              options={[
                { value: 'upcoming', label: 'Upcoming', count: upcoming.length },
                { value: 'past', label: 'Past', count: past.length },
              ]}
            />
          </div>
          {list.length === 0 ? (
            <Card className="p-6 text-center text-muted">{showingPast ? 'No past dates.' : 'Nothing coming up. Add the next date when you learn it.'}</Card>
          ) : (
            <div className="space-y-6">
              {[...groups.entries()].map(([month, items]) => (
                <section key={month}>
                  <h2 className="mb-2 text-sm font-semibold text-muted">{month}</h2>
                  <Card className="divide-y divide-line">
                    {items.map((d) => (
                      <div key={d.id} id={`item-${d.id}`} className="flex items-start gap-4 rounded-2xl p-4 transition-shadow">
                        <div className="w-14 shrink-0 rounded-lg bg-paper py-1.5 text-center">
                          <div className="text-[11px] font-semibold uppercase text-muted">{parseISODate(d.date).toLocaleDateString(undefined, { weekday: 'short' })}</div>
                          <div className="font-serif text-xl font-semibold leading-none">{Number(d.date.slice(8))}</div>
                        </div>
                        <button className="min-w-0 flex-1 text-left" onClick={() => edit({ kind: 'date', item: d })}>
                          <p className="font-medium">{d.title}</p>
                          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                            <span>{DATE_KIND_LABELS[d.kind]}</span>
                            {d.time && (
                              <span className="inline-flex items-center gap-1">
                                <Clock size={13} aria-hidden /> {formatTime(d.time)}
                              </span>
                            )}
                            {d.location && (
                              <span className="inline-flex items-center gap-1">
                                <MapPin size={13} aria-hidden /> {d.location}
                              </span>
                            )}
                          </p>
                          {d.notes && <p className="mt-1.5 whitespace-pre-wrap text-sm">{d.notes}</p>}
                        </button>
                        <div className="flex shrink-0 flex-col items-end gap-2">
                          <Badge tone={!showingPast && d.date <= addDaysISO(today, 7) ? 'warn' : 'neutral'}>{relativeDay(d.date, today)}</Badge>
                          {!showingPast && <IconButton label={`Add "${d.title}" to my calendar`} icon={Download} onClick={() => exportICS([d], d.title)} />}
                        </div>
                      </div>
                    ))}
                  </Card>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
