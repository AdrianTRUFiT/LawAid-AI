import React from 'react';
import { Mail, Phone, Plus, Users } from 'lucide-react';
import { useStore } from '../store';
import { forCase } from '../logic';
import { useEditor } from '../forms';
import { Button, Card, EmptyState, PageHeader } from '../ui';
import { CONTACT_ROLE_LABELS } from '../labels';
import { initials } from '../utils';
import { useFocusFromRoute } from '../hooks';
import type { ContactRole } from '../types';

const ORDER: ContactRole[] = ['my_lawyer', 'legal_staff', 'court', 'other_lawyer', 'other_party', 'witness', 'support', 'other'];

export default function Contacts() {
  const { data, activeCase } = useStore();
  const edit = useEditor();
  useFocusFromRoute();
  const all = forCase(data, 'contacts', activeCase?.id ?? null);
  const groups = ORDER.map((role) => ({ role, people: all.filter((c) => c.role === role).sort((a, b) => a.name.localeCompare(b.name)) })).filter((g) => g.people.length);

  return (
    <div>
      <PageHeader
        title="People"
        subtitle="Everyone involved in your case and how to reach them."
        actions={
          <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'contact', preset: { role: 'other' } })}>
            Add person
          </Button>
        }
      />
      {all.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No people yet"
          body="Add your lawyer, the court clerk, the other side's lawyer, witnesses, and anyone supporting you."
          action={
            <Button variant="primary" icon={Plus} onClick={() => edit({ kind: 'contact', preset: { role: activeCase?.representation === 'lawyer' ? 'my_lawyer' : 'court' } })}>
              Add a person
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {groups.map((g) => (
            <section key={g.role}>
              <h2 className="mb-2 text-sm font-semibold text-muted">{CONTACT_ROLE_LABELS[g.role]}</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 [&>*]:min-w-0">
                {g.people.map((p) => (
                  <Card key={p.id} id={`item-${p.id}`} className="p-4 transition-shadow">
                    <button className="flex w-full items-center gap-3 text-left" onClick={() => edit({ kind: 'contact', item: p })}>
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-paper text-sm font-semibold">{initials(p.name)}</span>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{p.name}</span>
                        {p.organization && <span className="block truncate text-sm text-muted">{p.organization}</span>}
                      </span>
                    </button>
                    {(p.phone || p.email) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {p.phone && (
                          <a href={`tel:${p.phone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm hover:bg-paper">
                            <Phone size={14} aria-hidden /> {p.phone}
                          </a>
                        )}
                        {p.email && (
                          <a href={`mailto:${p.email}`} className="inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-sm hover:bg-paper">
                            <Mail size={14} aria-hidden /> <span className="truncate">{p.email}</span>
                          </a>
                        )}
                      </div>
                    )}
                    {p.notes && <p className="mt-2 line-clamp-2 text-sm text-muted">{p.notes}</p>}
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
