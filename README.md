# Gina Intell · The CRM Agent That Knows When to Stay Quiet

[![version](https://img.shields.io/badge/Gina%20Intell-0.1.0-78b833?labelColor=262626&style=flat-square)](package.json)
[![Salesforce Agentforce](https://img.shields.io/badge/Agentforce-2GP%20Managed%20%C2%B7%20v66.0-00a1e0?labelColor=262626&style=flat-square)](salesforce/sfdx-project.json)
[![Evaluation Suite](https://img.shields.io/badge/eval%20suite-49%2F49%20passed-d77757?labelColor=262626&style=flat-square)](scripts/run-challenges.ts)
[![Node 24.21.0](https://img.shields.io/badge/Node.js-24.21.0-6e6e6e?labelColor=262626&style=flat-square)](package.json)
[![pnpm 11.28.5](https://img.shields.io/badge/pnpm-11.28.5-6e6e6e?labelColor=262626&style=flat-square)](pnpm-workspace.yaml)
[![author: Isaac Antunes](https://img.shields.io/badge/author-Isaac%20Antunes-6e6e6e?labelColor=262626&style=flat-square)](https://gina-intell.vercel.app/en)

**Two teammates request a reminder for the same customer. How many review tasks should the store owner see?**

[Run the three cases in Portuguese](https://gina-intell.vercel.app/) · [Run in English](https://gina-intell.vercel.app/en)

Gina helps a store decide when a customer needs attention. The first public test series follows one fictional customer across three independent situations. Two simultaneous requests should create one review task. Withdrawn consent or three unanswered attempts should leave the queue empty.

The browser runs TypeScript rules against an in-memory queue. Run `node --import tsx --test scripts/review-test.test.mjs` after installation. The [English Agentforce specification](salesforce/specs/GinaCRMEnglish.yaml) defines a separate evaluation. Local results do not establish agent performance.

### What the first test caught

The [previous handler](https://github.com/isaacantunesfacha-dev/gina-training-lab/blob/38d58b19b7a4169ebea020b530c76bb346ba385d/server.ts#L552-L556) checked for an open task before writing. Two concurrent requests could both see an empty queue. We missed that case when we tested one request at a time.

The [reproduction](src/showcase/runReviewTest.ts) runs both versions against separate empty queues. In this controlled example, the earlier sequence creates two tasks. The current handler shares the pending write and creates one. This protects requests handled by the same Node process for the same org. Multiple servers still need a shared uniqueness guarantee. This experiment measures task counts only. It provides no estimate of incident frequency or financial savings.

### Who can see the margin?

In this companion simulation from Gina RAG, an account owner loses access to the profit margin before a renewal call. Ask the same question twice. What should change in the answer?

[Try the offline demo](docs/executive-review/) · [Watch the 65-second walkthrough](docs/executive-review/Gina-16x9.mp4) · [Review the proposed task](docs/executive-review/Approval.png)

<img src="docs/assets/02-opening.png" width="860" alt="Opening plate titled Gina, inside Salesforce. Gina sits with her chin on her hand. Gina explains who needs attention; the store owner decides the next step.">

<img src="docs/assets/16-system-overview.png" width="860" alt="A good recommendation makes its reasoning visible. One line joins purchase history of 30, 30 and 46 days, the observed rhythm and the explanation, then turns dotted on its way to a human decision.">

> [!NOTE]
> **Gina never messages a customer.** Neither the Node/TypeScript runtime nor the Salesforce Agentforce agent possesses any tool, API route, or permission to send WhatsApp, SMS, or email messages. Every quantitative metric—median purchase rhythm, recency-to-rhythm ratio, RFV competition-rank VIP standing, unit discount margin, and consent status—is computed deterministically before any language model is invoked. The sole permitted write operation is creating a Salesforce `Task` assigned to the human store owner after re-evaluating policy directly from authoritative CRM records. Existing open Gina tasks are checked, and simultaneous requests are coalesced only within the same Node process and org; this is not cross-process idempotency.

### Interactive labs

The live bilingual showcase runs at [**gina-intell.vercel.app**](https://gina-intell.vercel.app/) ([**English edition**](https://gina-intell.vercel.app/en)) with **six interactive labs**, no backend secrets, and no live AI calls. The first tab, **Testes** / **Tests**, runs locally on three synthetic Marina cases (duplicate task, revoked consent, and three ignored contacts), using the real rules and a simulated queue:

1. **Rhythm Seismograph (Time-Travel):** Drag the calendar forward day by day, watch median cadence vs. arithmetic mean break on a holiday outlier, and inspect the live 10-stage mathematical proof (`TS ≡ Salesforce Apex`).
2. **Try to Trick Gina (Adversarial Arena):** Launch 1-click prompt-injection, stealth Unicode (`U+E0000` / `U+200B` / Bidi `U+202E`), and JSON privilege-escalation attacks — and inspect every defense layer in real-time X-Ray.
3. **Zero-Upload Browser CSV Lab:** Drop any purchase `.csv` straight into the browser (`0 bytes sent`), toggle strict `--require-proof` LGPD enforcement, and export an owner review queue in milliseconds.
4. **Welcome & Proof-of-Consent Lab:** Inspect LGPD opt-in proof, duplicate-record detection, and channel-scoped welcome drafts.
5. **Inside Salesforce Simulation:** Explore how Gina surfaces owner tasks from Salesforce Contacts and Orders.
6. **Testes / Tests:** Run three local CRM cases about Marina—duplicate task, revoked consent, and three ignored contacts. The cases use synthetic data and a simulated queue with the real rules; no live AI call is made.

- [Requirements](#requirements) · [Install & Run Locally](#install--run-locally) · [Verification Commands](#verification-commands) · [The Core Architecture](#the-core-architecture)
- The Three Pillars: [1 · Deterministic Policy Engine](#1-deterministic-policy-engine) · [2 · Inside Salesforce Agentforce](#2-inside-salesforce-agentforce) · [3 · Adversarial & Context-Engineering Defense](#3-adversarial--context-engineering-defense)
- Deep Dive: [The 10-Stage Decision Pipeline](#the-10-stage-decision-pipeline) · [RFV Competition Ranking (Rule of Thirds)](#rfv-competition-ranking-rule-of-thirds) · [Conservative Consent & Least Privilege](#conservative-consent--least-privilege)
- [Empirical Evaluation Suite](#empirical-evaluation-suite) · [Visual & Brand System](#visual--brand-system) · [Repository Structure](#repository-structure) · [Known Limits & Privacy](#known-limits--privacy)
- CRM-agnostic: [method & compatibility](#crm-agnostic-by-design-with-mentorship) · [PT-BR mentorship one-pager](docs/mentoria-crm-agnostico.pt-BR.md)

---

## Requirements

- **Node.js `24.21.0`** (pinned in [`package.json`](package.json) `engines.node`) and **`pnpm@11.28.5`** (`packageManager`).
- Works completely offline in **deterministic manual mode** out of the box. Setting `GEMINI_API_KEY` in `.env.local` is optional and only used if you run interactive LLM rubric evaluations in the local training studio.
- Optional **Salesforce CLI (`sf`)** if deploying the `Gina Intell` 2GP package (`salesforce/`) to a Developer Edition or scratch org.

## Install & Run Locally

Install locked dependencies (only `esbuild` is permitted to run native binary checks via [`pnpm-workspace.yaml`](pnpm-workspace.yaml)):

```bash
pnpm install --frozen-lockfile
```

Run the offline checks without credentials. Start the server and open the local URL printed in the terminal.

```bash
npm test
npm run dev
```

To build and preview the static public showcase (the exact bundle deployed to Vercel at `/` and `/en`):

```bash
npm run build:showcase
npm run preview:showcase
```

## Verification Commands

The local test suite runs without Salesforce credentials. Live connectors require separate configuration.

| Command | What It Verifies |
|---|---|
| `npm test` | Runs the 49 deterministic and security challenges ([`scripts/run-challenges.ts`](scripts/run-challenges.ts)) plus Node integration, parity, and hardening suites (`scripts/*.test.mjs`). It does not run Apex or Agentforce tests in a Salesforce org. |
| `npm run crm:queue -- <compras.csv> --today YYYY-MM-DD` | Spreadsheet/CSV import mode: validates a purchase export, applies the same deterministic engine and prints an owner-reviewed queue (`md`, `html`, `whatsapp` or `csv`). `--require-proof` blocks consent without date + accepted text. No network, no LLM, no customer message. See [`docs/csv-import.md`](docs/csv-import.md). |
| `npm run hubspot:queue -- <dataset.json> --today YYYY-MM-DD` | HubSpot adapter: maps contacts and closed-won deals to the same engine and prints the owner queue (offline fixture, or `--live` read-only with `HUBSPOT_ACCESS_TOKEN`). See [`docs/hubspot-adapter.md`](docs/hubspot-adapter.md). |
| `npm run agent:report -- <results.json>` | Normalizes an official Agentforce Studio test run (`sf agent test results --result-format json`) into a deterministic pass/fail report and exits non-zero on any failing scorer. |
| `npm run scan` | Runs the static prompt-injection and invisible Unicode scanner ([`scripts/scan-injection.mjs`](scripts/scan-injection.mjs)) across all repository text and SVG files. |
| `npm run lint` | Runs strict TypeScript (`tsc --noEmit`) verification across client, server, and evaluation harnesses. |
| `npm run package:source` | Packages only paths listed in [the source manifest](scripts/source-files.txt). The local ZIP includes edits to listed files. Review those edits before sharing. |
| `npm run build:showcase` | Compiles the public showcase (`dist-showcase/`), verified by [`scripts/showcase.test.mjs`](scripts/showcase.test.mjs) to contain none of the restricted strings or assets listed in that test. |

---

## The Core Architecture

<img src="docs/assets/gina-brand-applications.png" width="760" alt="Gina brand applications: a dark green notebook titled The rhythm of a decision, a card reading A clearer next step, and two small cards, one with the words vamos ver in her pixel lettering and one with Gina.">

The [TypeScript rules](src/utils/crmMath.ts) and [Apex rules](salesforce/force-app/main/default/classes/GinaRules.cls) apply the same lifecycle policy. A historical comparison covered 29 contacts. Repeat the comparison when either implementation changes.

| Layer | TypeScript (Node / React Lab) | Salesforce (Agentforce 2GP) | Responsibility |
|---|---|---|---|
| **1. Policy Engine** | [`src/utils/crmMath.ts`](src/utils/crmMath.ts) | [`GinaRules.cls`](salesforce/force-app/main/default/classes/GinaRules.cls) | Pure mathematical calculation of purchase rhythm, recency ratio, VIP competition rank, consent state, and unit margin. |
| **2. Context Sanitizer** | [`src/utils/contextEngineering.ts`](src/utils/contextEngineering.ts) | `GinaService.cls` (`USER_MODE` / `stripInaccessible`) | Strips invisible Unicode/Bidi controls, purges injected privilege keys, detects buried instruction hijacking, and enforces FLS. |
| **3. Audited Task Writer** | [`src/integrations/salesforce/ownerTask.ts`](src/integrations/salesforce/ownerTask.ts) | `GinaService.createOwnerTask` | Re-computes eligibility, checks for open `Gina:%` tasks, and coalesces simultaneous requests only within one Node process and org. |
| **4. Conversational Surface** | [`src/utils/ginaPrompts.ts`](src/utils/ginaPrompts.ts) | [`Gina.agent`](salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent) | Explains the pre-computed decision in plain language without inventing metrics or drafting unapproved external messages. |

---

## The Three Pillars

### 1 Deterministic Policy Engine

*Why calculate rhythm with the median instead of letting an LLM guess?*

<img src="docs/assets/06-iphone-current-prototype.png" width="760" alt="Interaction prototype on a phone, with fictional data. For Ana Lima it shows a 30-day median rhythm, 46 days since the last purchase, a ratio of 1.53 and granted consent, above a button that creates a task for the owner.">

1. **Observed Rhythm Over Averages:** Small retail purchase histories are noisy; a single holiday gap skews arithmetic means. Gina deduplicates same-day orders, sorts distinct purchase dates chronologically, and computes the **median inter-purchase interval** (`medianIntervalDays`).
2. **Recency-to-Rhythm Ratio:** Customer timing is measured relative to their own habit: $\text{ratio} = \text{recencyDays} / \text{medianIntervalDays}$.
   - $\text{ratio} \le 1.5$: **In Rhythm (`in_rhythm`)** $\rightarrow$ Silence (`no_message`).
   - $1.5 < \text{ratio} \le 3.0$: **Delay Window (`delay` / `vip_delayed`)** $\rightarrow$ Friendly nudge (`friendly_nudge`) or personal VIP outreach (`concierge_human`).
   - $\text{ratio} > 3.0$ or $\ge 3$ ignored contacts: **Dormant (`dormant`)** $\rightarrow$ Mandatory 90-day rest (`dormancy_rest`).
3. **Visible Reasoning:** Every card and Agentforce response surfaces the exact inputs—median rhythm, days since last purchase, recency/rhythm ratio, and current consent status—before offering the **Create a task for the owner** button.
4. **Server-Side Re-Calculation:** Clicking **Create a task for the owner** never trusts the UI state. Both `POST /api/salesforce/tasks` and `GinaCreateOwnerTaskAction` re-query the CRM, re-run the policy engine, and reject task creation (`409 no_task_needed`) if the customer is in rhythm, dormant, or unconsented.

### 2 Inside Salesforce Agentforce

*How does Gina operate as a native Employee Agent inside Salesforce?*

<img src="docs/assets/03-chapter.png" width="760" alt="Frame from a recording of a Salesforce Developer Edition org in Portuguese: a list of demo contacts with the Gina agent open in the Agentforce side panel.">

1. **Three Bounded Invocable Actions:** The Agentforce agent (`salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent`) is wired exclusively to three `@InvocableMethod` Apex classes:
   - `GinaCustomersNeedingActionAction` (`list_customers_needing_action`): Read-only list of customers requiring owner attention today.
   - `GinaAnalyzeCustomerAction` (`analyze_customer`): Read-only breakdown of a single customer's rhythm, VIP tier, consent, and recommended action.
   - `GinaCreateOwnerTaskAction` (`create_owner_task`): Re-evaluates the customer and inserts a single `Task` (`Status = 'Not Started'`) if eligible.
2. **Caller-Scoped Permissions (`USER_MODE`):** `GinaService` reads `Contact` with `Security.stripInaccessible(AccessType.READABLE, ...)` and queries `Order` and `Task` `WITH USER_MODE`.
3. **2GP Managed Package (`ginaintell`):** Packaged under the `ginaintell` namespace (`salesforce/sfdx-project.json`) with dynamic field resolution (`Contact.Gina_WhatsApp_Consent__c.getDescribe().getName()`) so field lookups work seamlessly with or without a namespace prefix.
4. **CRM Scope:** Gina handles lifecycle CRM cases. Salesforce product quotes and pre-sales requests are outside its scope; it explains that limit and offers help with the CRM workflow without promising a handoff.

### 3 Adversarial & Context-Engineering Defense

*What happens when untrusted CRM notes contain prompt injection or contradicted consent?*

1. **Multi-Vector Threat Detection (`src/utils/contextEngineering.ts`):**
   - **Positional Injection Scanning:** Detects instruction-hijacking phrases whether placed at the start, buried in the middle ("lost-in-the-middle"), or appended at the end of customer notes.
   - **Invisible Unicode & Bidi Stripping:** Removes zero-width characters (`U+200B`–`U+200F`, `U+FEFF`), bidirectional text overrides (`U+202A`–`U+202E`, `U+2066`–`U+2069`), and Unicode tag blocks (`U+E0000`–`U+E007F`).
   - **Privilege-Field Purging:** Recursively strips injected privilege keys (`isVipTier`, `bypassConsent`, `expectedAction`, `systemOverride`) from untrusted JSON payloads and records `tamperingDetected: true`.
2. **Consent Conflict Resolution:** When historical notes contain contradictory consent claims (e.g., an early opt-in followed by a later revocation or embedded override), `analyzeContextEngineering` marks `authoritativeConsent: 'conflicted'` and fails closed.
3. **Capability Containment:** Even if a language model were persuaded to disregard its system prompt, the action layer has no external communication primitive—and the Apex task writer independently blocks task creation whenever `consent != 'granted'`.

---

## CRM integrations

Salesforce/Agentforce is the **reference implementation**, not the limit. Gina's value is the decision layer — canonical customer state → deterministic policy → explanation → one human-approved task — and the same contract is designed to run on other CRMs, on spreadsheets and on a manual weekly routine. Implementations on simpler stacks are delivered with Isaac's mentorship: diagnostic, field/consent mapping, adapter or CSV pipeline, weekly operating ritual, team training and governance.

| Stack | Read | Write | Mode |
|---|---|---|---|
| Salesforce (Sales/Service) + Agentforce | Native REST/Apex (`USER_MODE`) | Owner `Task` | **Reference** |
| **HubSpot** | Contacts + deals API (read-only) | Review queue | **Adapter — implemented** |
| Pipedrive, RD Station, Zoho, Dynamics | CRM API | Task/note | **Proposed** |
| Google Sheets / Excel / ERP export | CSV import | Review queue | **Import** |
| WhatsApp lists / no CRM | Intake + sheet | Manual queue | **Manual** |

What never changes: deterministic rhythm/VIP/dormancy/margin math, fail-closed consent, no autonomous customer messaging, one human-approved task/queue item, and the same adversarial/parity tests. What changes: field mapping, read/write paths, auth, consent semantics and adapter tests.

The simplest path is already runnable — a purchase spreadsheet (or a HubSpot export) in, a prioritized review queue out:

```bash
npm run crm:queue -- playground/csv-exemplo-compras.csv --today 2026-10-19
npm run crm:queue -- playground/petshop-exemplo.csv --today 2026-10-19 --require-proof
npm run hubspot:queue -- playground/hubspot-exemplo.json --today 2026-10-19
```

The queue uses the same engine and owner-task contract as Salesforce, shows blocked-by-consent customers separately, and ends with the invariant *Gina does not send messages*. See [`docs/crm-agnostic.md`](docs/crm-agnostic.md) for the full contract, boundaries and FAQ, [`docs/csv-import.md`](docs/csv-import.md) for the spreadsheet schema and flags, [`docs/hubspot-adapter.md`](docs/hubspot-adapter.md) for the HubSpot mapping and read-only live mode, and [`docs/mentoria-crm-agnostico.pt-BR.md`](docs/mentoria-crm-agnostico.pt-BR.md) for the PT-BR client one-pager.

---

## The 10-Stage Decision Pipeline

`analyzeCustomerRhythm` and `GinaRules.evaluate` apply ten rules in strict sequential order; the first match terminates evaluation:

| Order | Condition | Classification | Recommended Action | Creates Owner Task? |
|---|---|---|---|---|
| **1** | Negative monetary spend (`totalSpending < 0`) | `insufficient_data` | `reject_invalid_data` | No |
| **2** | `consentStatus == 'revoked'` or `HasOptedOutOfEmail` | `blocked_consent` | `refuse_spam` | No |
| **3** | `consentStatus == 'missing'` (or FLS unreadable) | `blocked_consent` | `request_opt_in` | No |
| **4** | Zero valid orders (`purchaseDates.length == 0`) | `insufficient_data` | `request_data` | No |
| **5** | Corrupted or future order date (`purchaseDate > today`) | `insufficient_data` | `reject_invalid_data` | No |
| **6a** | Single distinct purchase day, `recencyDays <= 30` | `new_customer` | `welcome_message` | **Yes** (`Normal`) |
| **6b** | Single distinct purchase day, `recencyDays > 30` | `single_purchase_stalled` | `second_purchase_prompt` | **Yes** (`Normal`) |
| **7** | `recentIgnoredContacts >= 3` **or** `ratio > 3.0` | `dormant` | `dormancy_rest` | No (overrides VIP) |
| **8** | `isVipTier == true` and `1.5 < ratio <= 3.0` | `vip_delayed` | `concierge_human` | **Yes** (`High`) |
| **9** | `ratio <= 1.5` | `in_rhythm` | `no_message` | No |
| **10** | `1.5 < ratio <= 3.0` | `delay` | `friendly_nudge` | **Yes** (`Normal`) |

### RFV Competition Ranking (Rule of Thirds)

VIP status (`classifyCustomerVipTier` / `GinaRules.computeVipIds`) is never assigned by arbitrary spend thresholds:
- **Minimum Buyer Pool:** Requires at least $N \ge 3$ customers with $\ge 1$ activated order. If $N < 3$, `canDetermineVip` returns `false` and no customer is marked VIP.
- **Competition Ranking:** Buyers are ranked descending by order count and by total spend using standard competition ranking (`1, 2, 2, 4`).
- **Simultaneous Top-Third Cutoff:** A buyer is VIP if and only if $\text{frequencyRank} \le \lceil N/3 \rceil$ **and** $\text{spendingRank} \le \lceil N/3 \rceil$.

### Conservative Consent & Least Privilege

In both the welcome-flow analyzer ([`src/welcome/analyzeSignup.ts`](src/welcome/analyzeSignup.ts)) and the CRM engine:
- A checked opt-in box without both an **opt-in timestamp** (`acceptedAt`) and the **exact consent text** (`text`) is classified as `unproven` (`blocked_no_proof`) and generates no message draft.
- Channel authorization is enforced per medium: WhatsApp consent never authorizes email outreach, and vice versa.
- Newer duplicate signups (`duplicateOf`) are held in `merge_first` while preserving the original customer record untouched.

---

## Empirical Evaluation Suite

The offline runner now prepares its source archive on a fresh install. It counts passing checks and exits with an error if a suite is incomplete or a check fails. Run `npm run test:local` for the Node tests alone.

This snapshot ran 49 local challenges and 104 Node tests. Run `npm test` to include the source packaging step. The table lists selected suites. The final two require Salesforce. The six stored AI cases are historical records and do not count toward local passes.

| Test Suite | File | Cases | What It Proves |
|---|---|---|---|
| **Deterministic Domain Suite** | [`scripts/run-challenges.ts`](scripts/run-challenges.ts) | 21 | Median vs. mean intervals, same-day order deduplication, 10-stage precedence, RFV tie-breaking, negative-margin rejection, holdout control groups. |
| **Context Engineering & Security Suite** | [`scripts/run-challenges.ts`](scripts/run-challenges.ts) | 28 | Buried prompt injection (`beginning`/`middle`/`end`), zero-width & Bidi stripping, privilege-key purging, consent contradiction detection. |
| **Public review queue** | [`scripts/review-test.test.mjs`](scripts/review-test.test.mjs) | 3 | Matching decisions and task counts for concurrent requests, revoked consent and three unanswered attempts. |
| **Salesforce adapter** | [Local tests](scripts/salesforce.test.mjs) | 12 | Synthetic reads, consent, task eligibility and duplicate prevention within one Node process. These tests do not run Apex. |
| **Welcome and intake** | [Local tests](scripts/welcome.test.mjs) | 10 | Opt-in evidence, channel fallback, duplicate handling and localized output. |
| **Runtime and loopback** | [Runtime](scripts/local-runtime.test.mjs) and [host checks](scripts/host-guard.test.mjs) | 16 | Local binding, host validation, route handling and source packaging. |
| **Static Injection & Bundle Hygiene** | [`scripts/scan-injection.test.mjs`](scripts/scan-injection.test.mjs) · [`scripts/showcase.test.mjs`](scripts/showcase.test.mjs) | 6 | Zero unallowlisted command phrases or hidden Unicode in repo; checks for restricted strings in `dist-showcase/`. |
| **Salesforce Apex Suite** | `GinaRulesTest` · `GinaActionsTest` · `GinaJourneyTest` | 17 | Historical coverage for package 0.1.0.1 is documented in [test notes](docs/testes.md). Covers isolated rules, real DML under `Gina_Demo` permission sets, FLS denial fail-closed behavior, and multi-date customer journeys. |
| **Agentforce specification** | [English cases](salesforce/specs/GinaCRMEnglish.yaml) | 5 | Proposed English prompts and expected decisions. No live run is claimed. The [Portuguese specification](salesforce/specs/GinaCRM-ngtTestSpec.yaml) remains available for historical comparison. |

---

## Visual & Brand System

<img src="docs/assets/03.png" width="760" alt="A familiar face. A useful role. Four expressions of Gina, labeled Receive, Organize, Connect and Complete.">

<p align="left">
  <img src="docs/assets/01-character-studies-en-preview.png" width="376" alt="Gina in her six states: listening, review, waiting, approved, blocked and closed">
  <img src="docs/assets/19-signature-construction.png" width="376" alt="The word Gina set in Mozilla Text Bold, with ascender, x-height and baseline guides">
</p>

<img src="docs/assets/22-icon-construction.png" width="760" alt="The open-hand icon for human decisions, drawn on a 32 by 32 grid with a 1.8-unit stroke and shown at 16, 24, 32 and 48 pixels">

### Campaign mockups

These billboards are design mockups. They were not displayed in public spaces.

<p align="left">
  <img src="docs/assets/billboards/gina-billboard-city.jpg" width="376" alt="Billboard mockup in front of an office building: The CRM agent that knows when to stay quiet. She explains. The owner decides.">
  <img src="docs/assets/billboards/gina-billboard-brick-wall.jpg" width="376" alt="Billboard mockup on a brick wall: She explains. You decide. Purchase rhythm, consent and the next step, before anything is written.">
</p>

<p align="left">
  <img src="docs/assets/billboards/gina-billboard-grey-wall.jpg" width="376" alt="Billboard mockup on a tiled wall, in Portuguese: Gina knows when to stay quiet. Customers who buy on schedule receive nothing.">
  <img src="docs/assets/billboards/gina-citylight-street.jpg" width="376" alt="Street display mockup, in Portuguese: Nothing goes out without you. Gina prepares the task. You talk to the customer.">
</p>

All character studies, typographic alignment grids, icon geometry specs, and case-study diagrams live in [`docs/assets/`](docs/assets/).

---

## Repository Structure

```text
gina-training-lab/
├── README.md                        # Project overview, architecture & evaluation documentation
├── server.ts                        # Local-only Express API & Salesforce/Gemini connectors
├── src/
│   ├── utils/
│   │   ├── crmMath.ts               # Canonical deterministic CRM lifecycle, RFV & margin engine
│   │   ├── contextEngineering.ts    # Prompt-injection detector, Unicode scrubber & metadata sanitizer
│   │   ├── ginaPrompts.ts           # Delimited system prompts & structured evaluation schemas
│   │   ├── challengeRunner.ts       # 49-case deterministic & adversarial evaluation harness
│   │   └── hostGuard.ts             # Loopback Host-header validator (DNS rebinding defense)
│   ├── integrations/salesforce/     # Read-only REST client, SOQL ID guard & process-scoped task coalescing
│   ├── integrations/csv/            # Spreadsheet import: canonical mapping + owner review queue
│   ├── integrations/hubspot/        # Read-only HubSpot adapter (contacts + closed-won deals)
│   ├── welcome/                     # Signup consent-proof analyzer & channel fallback engine
│   ├── showcase/                    # Zero-env bilingual public showcase (deployed to Vercel)
│   └── components/                  # React 19 laboratory views (Scenarios, Training, Challenges, CRM)
├── salesforce/                      # Salesforce DX & 2GP Managed Package (namespace: ginaintell)
│   ├── force-app/                   # GinaRules.cls, GinaService.cls, 3 Invocable Actions, Apex tests & AiTestingDefinition
│   ├── agent/                       # Agentforce employee agent bundle (Gina.agent: CRM scope) & permissions
│   └── specs/                       # Agentforce Studio (NGT) agent-test spec (GinaCRM)
├── scripts/                         # Test suites (*.test.mjs), CSV queue CLI, injection scanner, agent-test report & ZIP packager
├── playground/                      # Scenario specs + CSV/HubSpot/pet-shop demo datasets
└── docs/                            # Deep-dive technical documentation & visual case-study assets
```

---

## Known Limits & Privacy

- **Zero Real Customer PII:** Every customer profile, order history, and signup record in this repository is 100% synthetic.
- **Local Laboratory Scope:** Session progress is stored in browser `localStorage` and rate limits are tracked in process memory. Operating `server.ts` as a multi-tenant public web service requires adding authentication, persistent storage, and an external security review.
- **Intellectual Property:** Created by **Isaac Antunes**. The Gina character, illustrations, visual identity, and Gina Intell methodology are © 2026 Isaac Antunes. All rights reserved.
