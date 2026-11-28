# LawAidAI

A private, on-device companion for people involved in a legal case. It helps you manage your case and your
relationship with your lawyer. It does **not** replace a lawyer and gives no legal advice.

## What it does

| Area | What the user gets |
| --- | --- |
| **Onboarding** | 3 steps: welcome and disclaimer, case details, lawyer and next date. Only the case name is required. |
| **Home** | Case stage tracker, "Needs your attention" alerts (overdue to-dos, lawyer past due, no contact in 21+ days, a hearing within 3 days, over budget), a setup checklist, and summaries of dates, to-dos, the lawyer relationship and costs. |
| **Dates & deadlines** | Upcoming and past dates grouped by month. Export one or all dates to a phone calendar (.ics, with a reminder 1 day before). |
| **To-dos** | Your tasks plus things you're waiting on your lawyer or others to do. |
| **My lawyer** | Contact card (tap to call or email), "waiting on my lawyer" follow-ups, a conversation log where promises turn into follow-ups automatically, questions and their answers, and **meeting prep** that builds an agenda you can copy, email or print. |
| **What happened** | A dated timeline of events in your own words. |
| **Documents** | Upload files (up to 25 MB, kept on the device in IndexedDB) or record paper-only documents. Filter, open, download, and mark what you've given your lawyer. |
| **Costs** | Bills and payments, running balance, budget use, a spending breakdown, flags for charges to ask about (these feed meeting prep), and CSV export. |
| **People** | Everyone involved, grouped by role. |
| **Legal terms & guide** | Case stages, a searchable plain-language glossary, tips, and suggested questions you can add with one click. |
| **Settings & backup** | Multiple cases, a printable case summary, a .zip backup (data plus files), restore, and erase all. |

Global search (Ctrl/⌘ K) and a quick **Add** menu are on every page. Deletes ask for confirmation and offer Undo.
Layout is responsive, with a bottom tab bar on phones.

## Privacy and data

All data is stored in the browser on this device (localStorage, plus IndexedDB for files). There is no server,
account, analytics or AI call. Users should download backups regularly. Settings explains this.

## Develop

```bash
npm install
npm run dev          # http://localhost:3007
npm run build        # type-check + production build to dist/
npm test             # unit tests (vitest)
npx vite preview --port 3007 &   # then:
npm run test:e2e     # full browser walk-through of every flow, desktop + mobile (Playwright)
```

Routing is hash-based (`#/dates`), so `dist/` can be deployed to any static host (Vercel, Netlify, S3) without rewrite rules.

## Code layout

The app lives in `src/app/`. `src/App.tsx` mounts it.

- `types.ts`, `labels.ts`: data model and user-facing labels
- `logic.ts`: pure reducer, selectors, search, agenda and summary builders (unit tested in `logic.test.ts`)
- `store.tsx`: React state, persistence, multi-tab sync, toasts
- `fileStore.ts`, `backup.ts`: document file storage, zip backup and restore
- `forms.tsx`: every create/edit dialog, with validation
- `Layout.tsx`, `views/*`: shell and screens

Older experimental modules (governance, financial and admin workbenches under `src/views`, `src/lib`, etc.) are no
longer routed in the user app. They are left in place for reference.
