# LawAid AI — Commercial Alignment (Founder Directive)

Status: **implemented in test mode, awaiting Founder approval. Not promoted to production. No live payment configuration changed.**

## 1. Preserved implementation (recoverable checkpoint)

| Checkpoint | Where |
| --- | --- |
| Founder-approved experience before this change | Commit `da0508aa024c1f4cbcbcd484d0fef4dc30624eac` on `claude/gifted-fermi-ippo5p`; local tag `checkpoint-2026-11-29-v1`. The git proxy refused tag pushes, so the commit hash is the durable reference. |
| Restore it | `git checkout da0508aa024c1f4cbcbcd484d0fef4dc30624eac` (or create a branch from it) |

Nothing existing was redesigned. Every prior feature test still passes (see Test evidence).

## 2. What changed (smallest necessary adjustments)

| Directive | Implementation |
| --- | --- |
| **Price $9.99 → $49.99** | Server default `PRICE_CENTS=4999`. Copy, FAQ, privacy and tests are updated. Stripe Sandbox check of a real session: `mode: payment`, `amount_total: 4999`, `usd`, `livemode: false`, no recurring price. Earlier $9.99 test purchases still restore (`LEGACY_PRICE_CENTS`). No subscription, no trial, no recurring fees. |
| **Positioning** | The sales page, FAQ, footer, Privacy and reports say: premium one-time digital product for legal and personal life transitions; organization, personal accountability and Performance Wellness; not a law firm, legal representative, medical provider or subscription AI chatbot; "Powered by TRUFiT Performance Wellness". |
| **Acquisition journey (AIOP)** | New free **Pressure Check** at the top of the sales page: (1) a campaign question, (2) a personal concern, (3) three adaptive questions, the first depending on the concern, (4) an instant Performance Wellness insight, (5) buy for $49.99 or get the report by email. Classification reuses the existing **AIOP engine unchanged** (`interpretAiopSession`: pressure category, posture, urgency, risk signals), plus its plain-language "trust summary" line. |
| **Seasonal campaigns** | `?campaign=holidays` (The Cost of the Holidays), `receipt` (Not everything comes with a receipt), `reflect` (Tired of making resolutions? Maybe it's time to reflect), `resilience` (Forget resolutions. Build resilience.). Each sets the opening question and is recorded with the report request. |
| **Performance Wellness reports** | One repeatable one-page format (`src/app/reports/report.ts`) for every product: what you told us → awareness → perspective → Under Pressure principle practice → three actions → next step. It uses the customer's actual answers and data, downloads as a standalone file, and can be printed or saved as PDF. Two uses today: the free Pressure Check insight, and the in-app **My Performance Wellness Report** (built from check-ins, practices and the case). |
| **Report by email + consent** | The email form needs a valid email and an explicit "Email me this personalized report" tick. The marketing opt-in is a **separate box, off by default**. Requests go to `POST /api/lead`, which forwards the report and consent record to your email/CRM automation (`LEAD_WEBHOOK_URL`). No database is added. Until a webhook is configured, the form says email delivery isn't available and the report can still be downloaded. |
| **Post-purchase Mind Mastery** | Shown only **after** the LawAid AI payment is confirmed and the access code is displayed. Benefits come first, then: *Program price $197.00 · Purchase credit −$49.99 · Total to add $147.01*, with **Add & Enroll** and **Continue to LawAid AI**. The credit is verified server-side against the real paid LawAid session in Stripe, and allowed once per purchase. It's a separate one-time checkout, never automatic, with no combined-value figures and no "remaining investment" wording. Mind Mastery can't be sold in live mode until `MIND_MASTERY_LIVE=on`. |
| **Bidirectional integration** | `src/app/products.ts` is a shared product catalog (LawAid AI, Mind Mastery, STAI@School "coming soon"). Owned products are stored locally under `trufit.products.v1`, and signed passes now carry a product id (`p`). A future Performance Wellness dashboard, or Mind Mastery offering LawAid AI, can use the same pass and catalog shape. The dashboard itself is not built. |
| **Offline / installable** | A service worker caches the app shell, so the installed app opens and works with local data offline. It was tested by going offline and reloading. Payment calls are never cached. The web manifest and icons already allowed home-screen install. |

## 3. Evaluations

**AIOP.** The existing implementation in `src/lib/aiop` and `src/views/AiopIntakeView.tsx` is rule-based TypeScript, deterministic, with no AI calls and no ongoing cost. It's preserved unchanged. Its internal language ("hidden dependency", "Verified Opportunity", "attributable sequencing") isn't customer-facing, so the Pressure Check reuses its classification and adds plain-language copy. The legacy AIOP intake view is still not routed in the customer app.

**External AI dependencies.** The customer app makes no calls to an LLM or any other AI service. `package.json` still lists `@google/genai`. It's only used by legacy, unrouted code (`src/lib/geminiService.ts` is already a local fallback stub), so it isn't in the customer bundle and costs nothing. I left it in place pending your decision. All guidance is authored content plus rules, so the core experience doesn't depend on AI.

**Local-first and portability.** Case and wellness data live on the device (localStorage, plus IndexedDB for files) and can be exported and imported as a backup zip. Purchases are recorded in Stripe and restored with email and access code.

**Payments and entitlement.** Stripe is the record of purchases; no database is used. Passes are signed with HMAC and checked at start-up, and forged passes re-lock the app. Live keys are refused unless `STRIPE_MODE=live`. Refunds don't automatically revoke access (a known limitation).

**Privacy and security.** Server secrets stay on the server. The site sends strict security headers (content security policy, no framing, HSTS). The Pressure Check runs in the browser and sends nothing unless the person asks for an emailed report.

## 4. Distribution investigation (no integrations built)

| Channel | Readiness | Notes |
| --- | --- | --- |
| Direct website | Ready (test mode) | Stripe Checkout, restore, offline, installable web app. |
| Installable app | Ready | Installs to the home screen on iOS, Android and desktop (PWA). App-store packaging (e.g. a wrapper) would be a separate project, with store review and the stores' commission policies on digital goods. |
| Etsy (digital download) | Needs a decision | Etsy delivers files, not app accounts. A workable model: the Etsy listing delivers a PDF with the web address and a unique access code, redeemed on a "redeem code" screen. That needs a code-issuing step (pre-generated codes or an Etsy order webhook) that doesn't exist yet. Check Etsy's current digital-item and off-platform-link policies before listing. Etsy buyers haven't opted into marketing, so don't add them to email lists without consent (this matches the existing Notion guidance). |
| Performance Wellness dashboard | Compatible | Shared product catalog, per-product signed passes, local `trufit.products.v1` store. |

## 5. Decisions requiring Founder approval

1. **The $49.99 price and positioning copy** on the sales page, FAQ and Privacy page.
2. **Pressure Check wording.** The concern list, follow-up questions, insights, actions and campaign headlines are my drafts using your campaign titles.
3. **The 12-principle practices** (adapted copy, flagged earlier) and the **Mind Mastery benefits** list (drawn from your Notion descriptions).
4. **Email provider for reports.** Choose the automation that receives `LEAD_WEBHOOK_URL` and sends the report (for example Zapier, Make, Klaviyo or Mailchimp). Also approve the consent wording.
5. **Mind Mastery fulfilment.** Where enrolled customers start the program (`VITE_MIND_MASTERY_ACCESS_URL`). Until it's set, the confirmation screen says access instructions will be emailed, which needs someone to actually send them. Also confirm the $147.01 credit offer can go live (`MIND_MASTERY_LIVE=on`).
6. **Refund policy and support email** (`VITE_SUPPORT_EMAIL`), and whether refunds should revoke access.
7. **Etsy distribution model**, if wanted (section 4).
8. **Removing `@google/genai`** from the dependencies (unused by the customer app).

## 6. Remaining blockers

- **Review URL:** the Vercel connector can't create projects (403). The project needs a one-time import in the Vercel dashboard (README → Deploy), and `STRIPE_SECRET_KEY` must be entered there.
- **Completed card payments:** these can't run from this sandbox, because its network proxy attaches the server key to the browser's Stripe requests. Your test purchase on the review link with card 4242 4242 4242 4242 completes this.
- **Gotham font:** licensing is unverified, so it isn't applied.

## 7. Test evidence (this change)

| Suite | Result |
| --- | --- |
| Unit tests: payments, Mind Mastery credit, leads, Pressure Check across all 216 answer combinations, reports, app logic | 43 / 43 pass |
| `scripts/e2e-commercial.cjs`: campaign → questions → insight → download → consented email (webhook received) → $49.99 Stripe checkout → Mind Mastery offer and server-side credit refusal → member report → cancelled enrollment → offline launch (desktop and phone) | 22 / 22 checks pass |
| Real Stripe Sandbox session | `payment`, 4999 USD, `livemode: false`, no recurring price |
| `scripts/e2e.cjs`: every existing feature on desktop, iPhone 13, iPhone SE and iPad Mini | 79 / 79 checks pass, no console errors |
| `scripts/e2e-wellness.cjs`: wellness tools, persistence, restore refusal against Stripe, forged-pass relock, API negatives (desktop and phone) | 28 / 28 checks pass |
| `scripts/responsive-audit.cjs`: 7 phone and tablet sizes, every page and dialog, now including the Pressure Check, insight report, restore dialog, Mind Mastery offer and member report | 0 issues |
