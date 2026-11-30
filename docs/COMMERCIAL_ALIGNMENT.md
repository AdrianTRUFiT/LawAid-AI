# LawAid AI — Commercial Alignment (Founder Directive)

> **Superseded pricing:** $9.99, $49.99 and the $147.01 Mind Mastery credit offer are superseded by the
> 29 Nov 2026 commercial authority below. Sections 2–7 are kept as the record of the earlier change.

## 0. Final commercial alignment & release qualification — 29 Nov 2026

**Commercial authority implemented (test mode only):** LawAid AI **$49** one-time · TRUFiT Mind Mastery **$197**
one-time · combined **$246** · **no purchase credits or discounted upgrades** · Mind Warriors Tribe free registration.

| Area | Reconciliation |
| --- | --- |
| Checkout | `PRICE_CENTS` default 4900. A real Sandbox session shows **$49.00**, mode `payment`, `livemode: false`. No Stripe products or prices were created or archived; the amount is defined in each session. |
| Earlier test purchases | $9.99 and $49.99 TEST purchases still restore (`LEGACY_PRICE_CENTS=999,4999`). |
| Mind Mastery | $197 flat; credit logic removed. The cross-product checkout is **off** unless `MIND_MASTERY_ENROLL=on` (server) and `VITE_MIND_MASTERY_ENROLL=on` (app), so LawAid AI's release doesn't depend on the Mind Mastery integration (79-A untouched). The offer shows benefits, then "$197 one-time", then "Enrollment opens soon". |
| Duplicate prevention | Checkout needs the receipt email. The server refuses a second LawAid purchase for an email that already has a paid one (409) and sends the customer to Restore. Stripe locks the checkout to that email (verified on the live Sandbox page). |
| Copy | Sales page, FAQ, Pressure Check next step, Privacy page and product catalog all say $49 and $197, with no credit wording. A test fails if $9.99, $49.99, $147.01 or "credit" appears on the sales page. |

**Deployment (corrected 29 Nov 2026):** the founder independently located the existing project **law-aid-ai**
(`prj_fI81bdR3izAst1O8pCNHOpjM4ap9`), Preview deployment `dpl_2QQeTnxuD3UAAZ56g8f31zzmZva6`, READY, built from
commit `d81659e`. No new project is needed. The earlier "no project" finding was wrong in its conclusion. The
connector this session uses can see only 8 projects in team "Adrian TRUFiT's projects", and law-aid-ai is not one of
them: get_project and get_deployment both return 404 in that team and with no team set. The project therefore sits
in a scope the connector hasn't been granted. This session's network also refuses `*.vercel.app` (403 at the
egress proxy).

**Where the payment block comes from (diagnosis):**

| Source | Finding |
| --- | --- |
| Application code | **Clean.** No `sk_`/`rk_` key, `STRIPE_SECRET_KEY` or `ACCESS_TOKEN_SECRET` appears in `src/`, `public/` or the built `dist/` bundle. The app loads no Stripe.js and no publishable key; payment happens on Stripe's hosted page. The key is read only in `api/_lib/core.js` and sent only server→Stripe. Every `/api/*` response was checked: checkout returns only `{id, url}`, and no response contains a key or `Bearer`. |
| Testing proxy | **The cause.** This cloud sandbox's egress proxy adds the saved Stripe credential to every request to `api.stripe.com`, including the browser's own requests from Stripe's checkout page. Stripe then rejects the card step (403, then 402). An ordinary browser has no such proxy, so this cannot happen for customers. |
| Stripe configuration | **No defect found.** A Sandbox session created at this commit shows `amount_total 4900`, `usd`, `livemode false`, mode `payment`, email locked, and metadata `product: lawaid-ai` plus an access code. |
| Preview configuration (30 Nov) | **Confirmed blocker.** On the preview, Buy shows "Payments are not available right now. Please try again later." That exact text exists only in `api/_lib/core.js` `assertConfigured`, error code `not_configured`, HTTP 503 from `POST /api/checkout`. It is thrown only when `STRIPE_SECRET_KEY` or `ACCESS_TOKEN_SECRET` is empty in the function's environment. So the serverless route is deployed and running; Stripe is never called, which rules out key permissions; and a live key would give a different message (`live_key_refused`). **Fix:** set both variables for the **Preview** environment of law-aid-ai, then redeploy. Vercel applies environment variables only to new deployments. No source change is needed. The connector still returns 404 for this project, so the logs and environment list could not be read from this session. |
| Release sequence (AC, 30 Nov) | Accepted order: (1) temporary protection of Production; (2) TEST secrets on **Preview only**; (3) genuine TEST purchase and WS_10 acceptance; (4) decide how existing free users are treated; (5) a separate Production configuration with LIVE credentials after approval; (6) verify the actual Production build (a promotion re-builds with Production variables, so it is not the same artifact). Step 1 impact: Vercel Authentication blocks requests at Vercel's edge. No source or browser data changes, and on-device case records stay in each visitor's browser and reappear once access returns. Build `667de06` has no service worker, so no cached copy keeps working while protected. Vercel Authentication offers four scopes: `preview`, `all_except_custom_domains` (Standard), `prod_deployment_urls_and_all_previews` and `all`. The engineering session cannot read or change the current scope or the plan's eligibility (connector 404). |
| Production vs Preview (30 Nov) | **Production predates the paywall; this is not by design.** `https://law-aid-ai.vercel.app/` serves `dpl_8mqapv91MDBTeiFMp2faJ8cRvdKV`, built from commit `667de06` ("Make LawAidAI mobile and tablet friendly", 28 Nov). That is commit 2 of this branch, one commit **before** `695e9d9`, which added the paywall, `/api/*` and `vercel.json`. At `667de06` the repository has no `Paywall`, no `api/` folder and no `vercel.json`, so Production has no entitlement check and no security headers. Preview (`dpl_2QQeTnxu…`, commit `d81659e`) has the $49 paywall but no server secrets. Both use the browser storage key `lawaid.data.v1`, and the current `normalizeData` reads `667de06`-era data, adding the missing wellness fields, so promoting keeps each visitor's case data on the same domain. **Smallest safe correction (founder-authorized only):** (1) set `STRIPE_SECRET_KEY` (test), `ACCESS_TOKEN_SECRET` and `STRIPE_MODE=test` for Preview **and** Production; (2) redeploy the Preview and pass the test purchase and acceptance there; (3) then promote that exact qualified deployment to Production. `dpl_8mqapv91…` stays available for Instant Rollback. Until then, Production remains unpaid-access, and that requires a founder decision. |
| Access control (30 Nov) | **No unpaid route found in this source.** Test at commit `d7d123c`, local server with no secrets (same as the preview), fresh browser with empty storage: `/`, `#/home`, `#/dates` and `#/settings` all show the $49 sales page; a fake `?session_id` stays on "Confirming" (verify 503); the purchase modal shows the `not_configured` message and stays locked. **Defect (fail-open when misconfigured):** a hand-written pass `{"token":"forged"}` in localStorage unlocks the app on a server without `ACCESS_TOKEN_SECRET`, because `/api/session` returns 503 and the app revokes only on 401. With the variables set, the same forged pass gets 401 and is removed: the app re-locks. The Preview variable fix therefore also closes this. Founder's own path is not yet identified: it needs the exact URL and the value of `localStorage.getItem('lawaid.access.v1')` from that browser. |
| Preview configuration (29 Nov) | **Unverified.** Stripe has **no checkout session from any `law-aid-ai` preview host**. Every session in the Sandbox came from `localhost:3007` or from older, unrelated hosts. Either nobody has pressed Buy on the preview yet, or its environment variables are missing or use another Stripe account. |

**Acceptance (PASS / FAIL / NOT RUN):**

| Requirement | Result | Evidence |
| --- | --- | --- |
| Genuine $49 TEST purchase | **NOT YET RUN on the preview.** No paid LawAid session exists in the Sandbox. Earlier in-session attempts were blocked by the testing proxy (see diagnosis above). | The real Sandbox checkout loads at $49.00 with the email locked. Pay returns `403 more_permissions_required` (Payment Methods Write) on `payment_pages/…/confirm`, because this sandbox's proxy attaches the server key `rk_test_…ISeD` to the browser's requests. After the founder's second key edit the permission is present, but Stripe then refuses with 402 (raw card data isn't accepted on requests authenticated with a secret key). This is a limitation of the cloud sandbox, not a product defect. **A genuine purchase needs an ordinary browser on a deployed review URL.** |
| Successful payment handling | **NOT RUN** (same block) | Server verification of paid sessions is covered by unit tests; no live-in-browser completion yet. |
| Declined payment handling | **NOT RUN** (same block) | Stripe shows the same 403 before it can decline the card. |
| Verified customer entitlement | **PASS (server)** / NOT RUN (real payment) | Signed per-product passes; forged pass re-locks the app (e2e); verify grants only paid sessions at $49 (unit). |
| Persistent access after reload | **PASS** | e2e-wellness, e2e-commercial (reload and offline). |
| Returning on another device | **PASS (refusal path)** / NOT RUN (success path) | Restore refuses an unknown email or code against real Stripe; success needs a real paid session. |
| Customer delivery and recovery | **PASS** (access code on screen, "email it to myself", restore), **NOT RUN** (Stripe receipt email: test mode sends none) | |
| Duplicate purchase prevention | **PASS** (unit, 409 + no checkout created) / NOT RUN (real second purchase) | |
| Pricing requalification | **PASS** | Regression on commit `9e5ae7a`: unit **44/44**, e2e features **79/79**, wellness and security **28/28**, commercial **22/22** (173 checks), responsive audit **0 issues** on 7 devices. |
| Independent acceptance (WS10) | **NOT STARTED** | Needs a review URL and an independent tester. I can't independently accept my own work. |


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
