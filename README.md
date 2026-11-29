# LawAid AI

A premium, independently usable digital product that helps people navigate legal and personal life transitions,
such as divorce and custody. It combines practical organization, personal accountability and the TRUFiT Performance
Wellness framework (the 12 Under Pressure principles). **Powered by TRUFiT Performance Wellness. $49 one-time
purchase, with no subscription, no trial and no recurring fees.**

LawAid AI is not a law firm, legal representative, medical provider or subscription AI chatbot, and it is not legal
advice or mental-health treatment. The app says so in onboarding, on the sales page, in
Stay steady and in Privacy & terms.

## What it does

| Area | What the user gets |
| --- | --- |
| **Sales page / paywall** | Starts with the free **Pressure Check**: a seasonal campaign question, a concern, 3 adaptive questions, then an instant personalized Performance Wellness insight. That insight is a downloadable one-page report and can be emailed with consent. Also on the page: the offer, what's inside, FAQ, a secure Stripe Checkout button ($49 one-time), Restore purchase, and Privacy & terms. |
| **Mind Mastery** | After the LawAid AI purchase is confirmed: TRUFiT Mind Mastery (30-Day Transformational Program), benefits first, then **$197 one-time** (no credits or upgrades). The cross-product checkout is off until qualified (`MIND_MASTERY_ENROLL=on`); until then it says "Enrollment opens soon". |
| **Performance Wellness Report** | One repeatable one-page format (awareness → perspective → principle practice → three actions → next step) built from the customer's real answers and data. Download it, or print / save as PDF. |
| **Purchase confirmation** | The purchase is verified server-side with Stripe. The customer sees their access code, with copy and "email it to myself", then continues straight into onboarding. |
| **Stay steady** | A daily 30-second check-in (stress, sleep, one thing I can control) with a 14-day trend. The **12 Under Pressure principles**, each with a meaning, a 2-minute practice, a private reflection and practice tracking. A 90-second breathing reset, a "what can I control?" sorter, hard-conversation prep, the Mind Warriors Tribe and TRUFiT Mind Mastery introduction, and crisis/support resources (988, 911, Domestic Violence Hotline). |
| **Onboarding** | 3 steps: welcome and disclaimer, case details, lawyer and next date. Only the case name is required. |
| **Home** | Case stage tracker, "Needs your attention" alerts (overdue to-dos, lawyer past due, no contact in 21+ days, a hearing within 3 days, over budget), a setup checklist, and summaries of dates, to-dos, the lawyer relationship and costs. |
| **Dates & deadlines** | Upcoming and past dates grouped by month. Export one or all dates to a phone calendar (.ics, with a reminder 1 day before). |
| **To-dos** | Your tasks plus things you're waiting on your lawyer or others to do. |
| **My lawyer** | Contact card (tap to call or email), "waiting on my lawyer" follow-ups, a conversation log where promises turn into follow-ups automatically, questions and their answers, and **meeting prep** that builds an agenda you can copy, email or print. |
| **What happened** | A dated timeline of events in your own words. |
| **Documents** | Upload files (up to 25 MB, kept on the device in IndexedDB) or record paper-only documents. Filter, open, download, and mark what you've given your lawyer. |
| **Costs** | Bills and payments, running balance, budget use, a spending breakdown, flags for charges to ask about (these feed meeting prep), and CSV export. |
| **People** | Everyone involved, grouped by role. |
| **Learn** | Divorce and separation guides (first days, money, children and co-parenting, communicating with an ex, housing, mediation, court day, self-care), each with lawyer questions to add in one tap and a related principle. Also case stages, a plain-language glossary, and tips for working with a lawyer. |
| **Settings & backup** | Multiple cases, a printable case summary, a .zip backup (data plus files), restore, and erase all. |

Global search (Ctrl/⌘ K) and a quick **Add** menu are on every page. Deletes ask for confirmation and offer Undo.

## Phones and tablets

- **Phones:** bottom tab bar (Home, Dates, Lawyer, Docs, More) and dialogs that slide up as bottom sheets.
- **Tablets (640–1023px, e.g. iPad portrait):** full-width content with a larger tab bar that adds To-dos and Costs. Pages switch to two columns from 768px.
- **1024px+ (iPad landscape, desktop):** sidebar navigation.
- **Touch screens:** every control has a tap area of at least 44px. Form text is 16px so iOS doesn't zoom in when a field is tapped. Dialogs don't pop the keyboard open unprompted.
- **Device fit:** respects notches and the home indicator, and supports landscape phones (dialogs compact on short screens).
- **Home screen:** can be installed like an app (manifest and app icons).

## Privacy and data

All case and wellness data is stored in the browser on the device (localStorage, plus IndexedDB for files). The only
server calls are the four payment endpoints below, which never receive case data. There are no analytics or
ad scripts. Settings explains backups.

## Payments (Stripe, one-time $49)

The server is four small functions in `api/` (Vercel serverless, Node 18+). They use no database and no SDK; Stripe is the record of purchases.

| Endpoint | What it does |
| --- | --- |
| `POST /api/checkout` | Needs the receipt email. Refuses a second LawAid purchase for an email that already owns it (409, then Restore). Creates a Stripe Checkout Session: mode `payment`, $49 USD, "LawAid AI — Lifetime Access", locked to that email. It generates an access code stored in the session and PaymentIntent metadata and on the Stripe invoice/receipt. With `product: "mind-mastery"` (only if `MIND_MASTERY_ENROLL=on`) it creates a $197 session after verifying a paid LawAid session, once per purchase. |
| `POST /api/verify` | Called after the redirect back from Stripe. It retrieves the session from Stripe and grants access only if it is `paid` at the expected amount for its product (LawAid $49, or an earlier $9.99/$49.99 test purchase; Mind Mastery $197), `usd`, `metadata.app == lawaid`, and in the configured mode. It returns an HMAC-signed access pass and the access code. |
| `POST /api/restore` | Takes the email and access code. It looks up that email's Checkout Sessions in Stripe, matches a paid LawAid purchase with that code, and returns an access pass. Any device can be restored this way. |
| `POST /api/lead` | Emailed Performance Wellness report requests from people who haven't bought. Requires a valid email and explicit consent; marketing opt-in is separate. Forwards to `LEAD_WEBHOOK_URL` (your email/CRM automation). Not available until one is set. |
| `POST /api/session` | Checks an access pass signature. The app calls it at start-up, re-locks if the pass is forged, and keeps working offline. |

Secrets stay on the server. The browser only ever sees the Checkout URL and the signed pass. Live keys are refused unless `STRIPE_MODE=live`.

**Server environment variables**

| Name | Value |
| --- | --- |
| `STRIPE_SECRET_KEY` | The LawAidAI **Sandbox** key. A restricted key needs **Checkout Sessions: Read + Write** and **PaymentIntents: Read** (used to stop duplicate Mind Mastery enrollment). No product or price permissions are needed, because items are defined in each session. |
| `ACCESS_TOKEN_SECRET` | 40+ random characters (e.g. `openssl rand -hex 32`). Changing it signs everyone out until they restore. |
| `STRIPE_MODE` | `test` (default). Use `live` only after live release is approved. |
| `APP_URL` | Optional canonical URL for Stripe redirects (defaults to the request's own origin). |
| `PRICE_CENTS` | LawAid AI price, default `4900` ($49). `LEGACY_PRICE_CENTS` (default `999,4999`) keeps earlier test purchases restorable. |
| `MIND_MASTERY_CENTS` / `MIND_MASTERY_ENROLL` / `MIND_MASTERY_LIVE` | Program price, default `19700` ($197, no credit). The checkout is off unless `MIND_MASTERY_ENROLL=on` (with `VITE_MIND_MASTERY_ENROLL=on` in the app). `MIND_MASTERY_LIVE=on` is also required in live mode. |
| `LEAD_WEBHOOK_URL` / `LEAD_WEBHOOK_SECRET` | Where emailed report requests go (HTTPS), plus an optional shared secret sent as `X-LawAid-Secret`. |

Optional public build variables (`VITE_*`):
- `VITE_MIND_MASTERY_ACCESS_URL`: where enrolled customers start the program.
- `VITE_SUPPORT_EMAIL`: shown on purchase, restore and privacy screens.
- `VITE_TRIBE_URL`: the Tribe card says "opens soon" until set.
- `VITE_MIND_MASTERY_URL`: hidden until set.

**Stripe account:** the existing LawAidAI Sandbox (`acct_1T8LzwBSGXYWH40s`; Checkout shows "LawAidAI · Sandbox"). Its earlier "LawAidAI Subscription Test Mode" product is subscription-based and is deliberately not used. No subscription is created.

## Deploy (Vercel)

1. Vercel → **Add New → Project** → import `AdrianTRUFiT/LawAid-AI` into "Adrian TRUFiT's projects". Name it `lawaid-ai`. `vercel.json` sets the framework, build and security headers.
2. **Settings → Environment Variables**: add `STRIPE_SECRET_KEY`, `ACCESS_TOKEN_SECRET` and `STRIPE_MODE=test` for Production and Preview. Then redeploy.
3. Until this branch is merged, set **Settings → Git → Production Branch** to `claude/gifted-fermi-ippo5p`, or open the branch's preview URL.
4. To let people without a Vercel login test the preview URLs, turn off **Settings → Deployment Protection** for previews.
5. Test purchase: card `4242 4242 4242 4242`, any future date, any CVC/ZIP. Declined card: `4000 0000 0000 0002`. Use "Back" on Stripe's page to cancel.

## Develop

```bash
npm install
npm run dev          # http://localhost:3007
npm run build        # type-check + production build to dist/
npm test             # unit tests (vitest)
npm start            # production-like server: dist/ + /api on one origin (needs the env vars above)
# with the server running (LAWAID_ACCESS_FILE = a pass signed by that server):
npm run test:e2e         # every feature on desktop, iPhone 13, iPhone SE and iPad Mini
npm run test:responsive  # every page + dialog on 7 phone/tablet sizes (layout, tap targets, input size)
node scripts/e2e-wellness.cjs   # wellness tools, persistence, restore refusal, forged-pass relock, API checks
node scripts/e2e-commercial.cjs # campaign Pressure Check → insight → report download/email → $49 checkout (email first) →
                                # Mind Mastery $197 (enrollment off) → member report → offline launch
node scripts/e2e-purchase.cjs   # full purchase through real Stripe Checkout (test card 4242), access code,
                                # onboarding, persistence, restore on a second device
```

Routing is hash-based (`#/dates`), so `dist/` can be deployed to any static host (Vercel, Netlify, S3) without rewrite rules.

## Commercial alignment

`docs/COMMERCIAL_ALIGNMENT.md` covers the current status, evaluations (AIOP, AI dependencies, distribution), the decisions
awaiting Founder approval, and test evidence.

## Code layout

The app lives in `src/app/` and the payment server in `api/`. `src/App.tsx` mounts the app behind the paywall
(`src/app/access.tsx`).

- `wellness/principles.ts`: the 12 Under Pressure principles. The names, order, angles and boundaries come from the founder's Notion records (KCC-001 lane table, PUP-ARCH-001). The plain-language practices are adaptations pending founder review.
- `wellness/divorceGuide.ts`: divorce and legal-transition education
- `views/Paywall.tsx`, `views/Steady.tsx`, `views/Privacy.tsx`, `components/GoFurther.tsx`
- `acquisition/`: the Pressure Check (reuses `src/lib/aiop` unchanged) and seasonal campaigns
- `reports/`: the one-page Performance Wellness Report (model, HTML renderer, view, email form)
- `products.ts`: the TRUFiT product catalog shared with future products; `components/MindMasteryOffer.tsx`
- `public/sw.js`: offline support

- `types.ts`, `labels.ts`: data model and user-facing labels
- `logic.ts`: pure reducer, selectors, search, agenda and summary builders (unit tested in `logic.test.ts`)
- `store.tsx`: React state, persistence, multi-tab sync, toasts
- `fileStore.ts`, `backup.ts`: document file storage, zip backup and restore
- `forms.tsx`: every create/edit dialog, with validation
- `Layout.tsx`, `views/*`: shell and screens

Older experimental modules (governance, financial and admin workbenches under `src/views`, `src/lib`, etc.) are no
longer routed in the user app. They are left in place for reference.
