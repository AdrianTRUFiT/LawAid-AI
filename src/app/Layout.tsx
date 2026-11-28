import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  CircleDollarSign,
  FileText,
  Home,
  ListChecks,
  Menu,
  MessageSquareText,
  NotebookPen,
  Plus,
  Scale,
  Search,
  Settings,
  Users,
  X,
  CircleHelp,
  PhoneCall,
} from 'lucide-react';
import { useStore } from './store';
import { navigate, Route, useLocation } from './router';
import { EditorKind, useEditor } from './forms';
import { Modal } from './ui';
import { searchCase } from './logic';

interface NavItem {
  route: Route;
  label: string;
  icon: React.ElementType;
}

export function useNav(): { group: string; items: NavItem[] }[] {
  const { activeCase } = useStore();
  const lawyerLabel = activeCase?.representation === 'lawyer' ? 'My lawyer' : 'Questions & advice';
  return [
    { group: '', items: [{ route: 'home', label: 'Home', icon: Home }] },
    {
      group: 'Stay on track',
      items: [
        { route: 'dates', label: 'Dates & deadlines', icon: CalendarDays },
        { route: 'todos', label: 'To-dos', icon: ListChecks },
        { route: 'lawyer', label: lawyerLabel, icon: MessageSquareText },
      ],
    },
    {
      group: 'My records',
      items: [
        { route: 'journal', label: 'What happened', icon: NotebookPen },
        { route: 'documents', label: 'Documents', icon: FileText },
        { route: 'costs', label: 'Costs', icon: CircleDollarSign },
        { route: 'contacts', label: 'People', icon: Users },
      ],
    },
    {
      group: 'Help',
      items: [
        { route: 'guide', label: 'Legal terms & guide', icon: BookOpen },
        { route: 'settings', label: 'Settings & backup', icon: Settings },
      ],
    },
  ];
}

const ADD_OPTIONS: { kind: EditorKind; label: string; icon: React.ElementType; preset?: any }[] = [
  { kind: 'date', label: 'Date or deadline', icon: CalendarDays },
  { kind: 'task', label: 'To-do', icon: ListChecks },
  { kind: 'communication', label: 'Log a call or meeting', icon: PhoneCall },
  { kind: 'question', label: 'Question to ask', icon: CircleHelp },
  { kind: 'journal', label: 'Note about what happened', icon: NotebookPen },
  { kind: 'document', label: 'Document', icon: FileText },
  { kind: 'cost', label: 'Bill or payment', icon: CircleDollarSign },
  { kind: 'contact', label: 'Person', icon: Users, preset: { role: 'other' } },
];

function AddMenu({ compact }: { compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const edit = useEditor();
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="inline-flex items-center gap-1.5 rounded-lg bg-ink px-3 py-2 text-sm font-medium text-white hover:bg-ink-soft"
      >
        <Plus size={17} aria-hidden />
        {compact ? <span className="sr-only">Add</span> : 'Add'}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-xl border border-line bg-white py-1 shadow-xl">
          {ADD_OPTIONS.map((o) => (
            <button
              key={o.kind}
              role="menuitem"
              onClick={() => {
                setOpen(false);
                edit({ kind: o.kind, preset: o.preset } as any);
              }}
              className="flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm hover:bg-paper"
            >
              <o.icon size={17} className="text-muted" aria-hidden />
              {o.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function CaseSwitcher() {
  const { data, activeCase, dispatch } = useStore();
  const edit = useEditor();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between gap-2 rounded-xl bg-white/10 px-3 py-2.5 text-left hover:bg-white/15"
      >
        <span className="min-w-0">
          <span className="block text-[11px] uppercase tracking-wider text-white/60">Case</span>
          <span className="block truncate text-sm font-medium text-white">{activeCase?.name}</span>
        </span>
        <ChevronDown size={16} className="shrink-0 text-white/70" aria-hidden />
      </button>
      {open && (
        <div className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-line bg-white py-1 text-ink shadow-xl">
          {data.cases.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                dispatch({ type: 'setActiveCase', id: c.id });
                setOpen(false);
                navigate('home');
              }}
              className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-paper"
            >
              <span className="truncate">{c.name}</span>
              {c.id === activeCase?.id && <Check size={15} className="text-accent" aria-label="Current case" />}
            </button>
          ))}
          <div className="my-1 border-t border-line" />
          <button
            onClick={() => {
              setOpen(false);
              edit({ kind: 'case' });
            }}
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-accent hover:bg-paper"
          >
            <Plus size={15} aria-hidden /> Start another case
          </button>
        </div>
      )}
    </div>
  );
}

function SearchDialog({ onClose }: { onClose: () => void }) {
  const { data, activeCase } = useStore();
  const [q, setQ] = useState('');
  const hits = useMemo(() => searchCase(data, activeCase?.id ?? null, q), [data, activeCase, q]);
  return (
    <Modal title="Search this case" onClose={onClose} wide>
      <input
        type="search"
        aria-label="Search"
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search dates, notes, documents, people…"
        className="w-full rounded-lg border border-line px-3 py-2.5 text-[15px] focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
      />
      <div className="mt-4 min-h-[6rem]">
        {!q.trim() ? (
          <p className="text-sm text-muted">Type a word, name, or date to find anything you've saved.</p>
        ) : hits.length === 0 ? (
          <p className="text-sm text-muted">Nothing matches “{q}”.</p>
        ) : (
          <ul className="divide-y divide-line">
            {hits.map((h) => (
              <li key={h.kind + h.id}>
                <button
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-paper"
                  onClick={() => {
                    onClose();
                    navigate(h.route as Route, { focus: h.id });
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{h.title}</span>
                    <span className="block text-xs text-muted">{h.detail}</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-paper px-2 py-0.5 text-xs text-muted">{h.kind}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Modal>
  );
}

export default function Layout({ children }: { children: React.ReactNode }) {
  const { route } = useLocation();
  const nav = useNav();
  const { saveError } = useStore();
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    setMoreOpen(false);
    window.scrollTo(0, 0);
  }, [route]);

  const all = nav.flatMap((g) => g.items);
  const current = all.find((i) => i.route === route);
  useEffect(() => {
    document.title = current && route !== 'home' ? `${current.label} · LawAidAI` : 'LawAidAI — Your legal case, organized';
  }, [current, route]);

  const NavLink = ({ item, onClick }: { item: NavItem; onClick?: () => void }) => (
    <a
      href={`#/${item.route}`}
      onClick={onClick}
      aria-current={route === item.route ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
        route === item.route ? 'bg-white text-ink font-medium' : 'text-white/75 hover:bg-white/10 hover:text-white'
      }`}
    >
      <item.icon size={18} aria-hidden />
      {item.label}
    </a>
  );

  const mobileTabs: NavItem[] = [all[0], all[1], all[3], all[5]];

  return (
    <div className="min-h-screen md:flex">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[80] focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      {/* Desktop sidebar */}
      <aside className="no-print hidden w-64 shrink-0 flex-col bg-ink px-3 py-5 md:sticky md:top-0 md:flex md:h-screen">
        <a href="#/home" className="mb-5 flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-ink">
            <Scale size={18} aria-hidden />
          </span>
          <span className="font-serif text-xl font-semibold text-white">LawAidAI</span>
        </a>
        <CaseSwitcher />
        <nav aria-label="Main" className="mt-5 flex-1 space-y-5 overflow-y-auto">
          {nav.map((g) => (
            <div key={g.group || 'top'}>
              {g.group && <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-wider text-white/45">{g.group}</div>}
              <div className="space-y-0.5">
                {g.items.map((i) => (
                  <NavLink key={i.route} item={i} />
                ))}
              </div>
            </div>
          ))}
        </nav>
        <p className="mt-4 px-3 text-[11px] leading-relaxed text-white/50">
          LawAidAI helps you stay organized. It is not a law firm and does not give legal advice.
        </p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-40 flex h-14 items-center gap-3 border-b border-line bg-paper/90 px-4 backdrop-blur md:h-16 md:px-8">
          <a href="#/home" className="flex items-center gap-2 md:hidden" aria-label="LawAidAI home">
            <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ink text-white">
              <Scale size={15} aria-hidden />
            </span>
          </a>
          <button
            onClick={() => setSearchOpen(true)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-left text-sm text-muted hover:border-ink/30 md:max-w-md"
          >
            <Search size={16} aria-hidden />
            <span className="truncate">Search your case</span>
            <kbd className="ml-auto hidden rounded border border-line px-1.5 text-[11px] md:inline">Ctrl K</kbd>
          </button>
          <div className="ml-auto">
            <AddMenu />
          </div>
        </header>

        {saveError && (
          <div role="alert" className="no-print border-b border-danger/30 bg-danger-soft px-4 py-2 text-sm text-danger md:px-8">
            {saveError}
          </div>
        )}

        <main id="main" className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 md:px-8 md:pb-12 md:pt-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav aria-label="Main" className="no-print fixed inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] md:hidden">
        {mobileTabs.map((i) => (
          <a
            key={i.route}
            href={`#/${i.route}`}
            aria-current={route === i.route ? 'page' : undefined}
            className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${route === i.route ? 'text-ink font-semibold' : 'text-muted'}`}
          >
            <i.icon size={20} aria-hidden />
            <span className="max-w-full truncate px-1">{i.route === 'lawyer' ? 'Lawyer' : i.route === 'dates' ? 'Dates' : i.label}</span>
          </a>
        ))}
        <button
          onClick={() => setMoreOpen(true)}
          className={`flex flex-col items-center gap-0.5 py-2 text-[11px] ${!mobileTabs.some((t) => t.route === route) ? 'text-ink font-semibold' : 'text-muted'}`}
        >
          <Menu size={20} aria-hidden />
          More
        </button>
      </nav>

      {moreOpen && (
        <div className="fixed inset-0 z-50 bg-ink/40 md:hidden" onClick={() => setMoreOpen(false)}>
          <div className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-ink px-3 pb-8 pt-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex items-center justify-between px-2">
              <span className="font-serif text-lg font-semibold text-white">Menu</span>
              <button aria-label="Close menu" className="rounded-lg p-2 text-white/80" onClick={() => setMoreOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <CaseSwitcher />
            <div className="mt-4 grid grid-cols-1 gap-0.5">
              {all.map((i) => (
                <NavLink key={i.route} item={i} onClick={() => setMoreOpen(false)} />
              ))}
            </div>
          </div>
        </div>
      )}

      {searchOpen && <SearchDialog onClose={() => setSearchOpen(false)} />}
    </div>
  );
}
