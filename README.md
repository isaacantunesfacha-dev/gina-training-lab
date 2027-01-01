# Gina Intell · The CRM Agent That Knows When to Stay Quiet

[![version](https://img.shields.io/badge/Gina%20Intell-0.1.0-78b833?labelColor=262626&style=flat-square)](package.json)
[![Salesforce Agentforce](https://img.shields.io/badge/Agentforce-2GP%20Managed%20%C2%B7%20v66.0-00a1e0?labelColor=262626&style=flat-square)](salesforce/sfdx-project.json)
[![Evaluation Suite](https://img.shields.io/badge/offline%20challenges-49%2F49%20passed-d77757?labelColor=262626&style=flat-square)](scripts/run-challenges.ts)
[![Node 24.21.0](https://img.shields.io/badge/Node.js-24.21.0-6e6e6e?labelColor=262626&style=flat-square)](package.json)
[![pnpm 11.28.5](https://img.shields.io/badge/pnpm-11.28.5-6e6e6e?labelColor=262626&style=flat-square)](pnpm-workspace.yaml)
[![author: Isaac Antunes](https://img.shields.io/badge/author-Isaac%20Antunes-6e6e6e?labelColor=262626&style=flat-square)](https://gina-intell.vercel.app/en)

**Two teammates request a reminder for the same customer. How many review tasks should the store owner see?**

[Run the three cases in Portuguese](https://gina-intell.vercel.app/) · [Run in English](https://gina-intell.vercel.app/en)

Gina helps a store decide when a customer needs attention. The first public test series follows one fictional customer across three independent situations. Two simultaneous requests should create one review task. Withdrawn consent or three unanswered attempts should leave the queue empty.

The browser runs TypeScript rules against an in-memory queue. Run `node --import tsx --test scripts/review-test.test.mjs` after installation. The [English Agentforce specification](salesforce/specs/GinaCRMEnglish.yaml) defines a separate evaluation.

### What the first test caught

The [previous handler](https://github.com/isaacantunesfacha-dev/gina-training-lab/blob/38d58b19b7a4169ebea020b530c76bb346ba385d/server.ts#L552-L556) checked for an open task before writing. Two concurrent requests could both see an empty queue. We missed that case when we tested one request at a time.

The [reproduction](src/showcase/runReviewTest.ts) runs both versions against separate empty queues. In this controlled example, the earlier sequence creates two tasks. The current handler shares the pending write and creates one. This protects requests handled by the same Node process for the same org. Multiple servers still need a shared uniqueness guarantee.

### Who can see the margin?

In this companion simulation from Gina RAG, an account owner loses access to the profit margin before a renewal call. Ask the same question twice. What should change in the answer?

[Try the offline demo](docs/executive-review/) · [Watch the 65-second walkthrough](docs/executive-review/Gina-16x9.mp4) · [Review the proposed task](docs/executive-review/Approval.png)

<img src="docs/assets/02-opening.png" width="860" alt="Opening plate titled Gina, inside Salesforce. Gina sits with her chin on her hand. Gina explains who needs attention; the store owner decides the next step.">

<img src="docs/assets/16-system-overview.png" width="860" alt="A good recommendation makes its reasoning visible. One line joins purchase history of 30, 30 and 46 days, the observed rhythm and the explanation, then turns dotted on its way to a human decision.">

> [!NOTE]
> **Gina never messages a customer.** No tool, API route or permission exists to send WhatsApp, SMS or email, in Node or in Agentforce. Purchase rhythm, recency ratio, VIP rank, margin and consent are calculated in code before any language model runs. The only write is a Salesforce `Task` for the store owner, created after the rules run again on the current CRM record. Duplicate requests are merged within one Node process and org, not across servers.

### Interactive labs

The showcase runs at [gina-intell.vercel.app](https://gina-intell.vercel.app/en) in English and [Portuguese](https://gina-intell.vercel.app/). It has six tabs, all running in the browser on synthetic data:

1. **Tests:** three cases about Marina, a fictional customer: a duplicate task, withdrawn consent and three ignored contacts.
2. **Seismograph:** drag the calendar and see how the median purchase interval holds up when a holiday gap distorts the average.
3. **Try to trick:** send prompt injection, hidden Unicode or a JSON privilege change, and see which check catches it.
4. **Local CSV:** open a purchase `.csv` in the browser and export the review queue. The file is not uploaded.
5. **Welcome:** check opt-in proof, duplicate signups and a welcome draft for each channel.
6. **Salesforce:** see owner tasks built from example Contacts and Orders.

- [Requirements](#requirements) · [Install and run](#install-and-run) · [Commands](#commands) · [Architecture](#architecture)
- [Policy engine](#policy-engine) · [Agentforce](#agentforce) · [Prompt-injection defense](#prompt-injection-defense) · [CRM integrations](#crm-integrations)
- [Decision pipeline](#decision-pipeline) · [VIP ranking](#vip-ranking) · [Consent rules](#consent-rules)
- [Evaluation suite](#evaluation-suite) · [Visual and brand system](#visual-and-brand-system) · [Repository structure](#repository-structure) · [Limits and privacy](#limits-and-privacy)

---

## Requirements

- **Node.js `24.21.0`** (pinned in [`package.json`](package.json) `engines.node`) and **`pnpm@11.28.5`** (`packageManager`).
- Runs offline by default. `GEMINI_API_KEY` in `.env.local` is optional and only used for LLM rubric evaluations in the local training studio.
- **Salesforce CLI (`sf`)**, only for deploying the `Gina Intell` 2GP package (`salesforce/`) to a Developer Edition or scratch org.

## Install and run

Install the locked dependencies. Only `esbuild` may run install scripts ([`pnpm-workspace.yaml`](pnpm-workspace.yaml)).

```bash
pnpm install --frozen-lockfile
```

Run the offline checks without credentials. Start the server and open the local URL printed in the terminal.

```bash
npm test
npm run dev
```

Build and preview the public showcase:

```bash
npm run build:showcase
npm run preview:showcase
```

## Commands

The local test suite runs without Salesforce credentials. Live connectors require separate configuration.

| Command | What it does |
|---|---|
| `npm test` | Runs the 49 deterministic and security challenges ([`scripts/run-challenges.ts`](scripts/run-challenges.ts)) plus Node integration, parity, and hardening suites (`scripts/*.test.mjs`). It does not run Apex or Agentforce tests in a Salesforce org. |
| `npm run crm:queue -- <compras.csv> --today YYYY-MM-DD` | Spreadsheet/CSV import mode: validates a purchase export, applies the same rules and prints a review queue (`md`, `html`, `whatsapp` or `csv`). `--require-proof` blocks consent without date + accepted text. Runs offline. See [`docs/csv-import.md`](docs/csv-import.md). |
| `npm run hubspot:queue -- <dataset.json> --today YYYY-MM-DD` | HubSpot adapter: maps contacts and closed-won deals to the same rules and prints the owner queue (offline fixture, or `--live` read-only with `HUBSPOT_ACCESS_TOKEN`). See [`docs/hubspot-adapter.md`](docs/hubspot-adapter.md). |
| `npm run agent:report -- <results.json>` | Normalizes an official Agentforce Studio test run (`sf agent test results --result-format json`) and reports PASS (0), FAIL (1) or INCOMPLETE (2). Missing evaluators cannot pass. |
| `npm run scan` | Scans for prompt injection and invisible Unicode ([`scripts/scan-injection.mjs`](scripts/scan-injection.mjs)) in all repository text and SVG files. |
| `npm run lint` | Type-checks client, server and test code (`tsc --noEmit`). |
| `npm run package:source` | Packages only paths listed in [the source manifest](scripts/source-files.txt). The local ZIP includes edits to listed files. Review those edits before sharing. |
| `npm run build:showcase` | Builds the public showcase into `dist-showcase/`. [`scripts/showcase.test.mjs`](scripts/showcase.test.mjs) checks the build for restricted strings and files. |

---

## Architecture

<img src="docs/assets/gina-brand-applications.png" width="760" alt="Gina brand applications: a dark green notebook titled The rhythm of a decision, a card reading A clearer next step, and two small cards, one with the words let’s see in her pixel lettering and one with Gina.">

The [TypeScript rules](src/utils/crmMath.ts) and [Apex rules](salesforce/force-app/main/default/classes/GinaRules.cls) apply the same policy. Their results matched on 29 contacts.

| Layer | TypeScript (Node / React Lab) | Salesforce (Agentforce 2GP) | Responsibility |
|---|---|---|---|
| **Policy engine** | [`src/utils/crmMath.ts`](src/utils/crmMath.ts) | [`GinaRules.cls`](salesforce/force-app/main/default/classes/GinaRules.cls) | Calculates purchase rhythm, recency ratio, VIP rank, consent state and unit margin. |
| **Context sanitizer** | [`src/utils/contextEngineering.ts`](src/utils/contextEngineering.ts) | `GinaService.cls` (`USER_MODE` / `stripInaccessible`) | Removes invisible Unicode and injected privilege keys, flags embedded instructions and enforces field-level security. |
| **Task writer** | [`src/integrations/salesforce/ownerTask.ts`](src/integrations/salesforce/ownerTask.ts) | `GinaService.createOwnerTask` | Recalculates eligibility, checks for open `Gina:%` tasks and merges simultaneous requests within one Node process and org. |
| **Conversation** | [`src/utils/ginaPrompts.ts`](src/utils/ginaPrompts.ts) | [`Gina.agent`](salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent) | Explains the calculated decision in plain language. |

---

## How it works

### Policy engine

<img src="docs/assets/06-iphone-current-prototype.png" width="760" alt="Interaction prototype on a phone, with fictional data. For Ana Lima it shows a 30-day median rhythm, 46 days since the last purchase, a ratio of 1.53 and granted consent, above a button that creates a task for the owner.">

1. **Median rhythm.** One holiday gap can distort an average. Gina merges same-day orders, sorts the purchase dates and takes the median interval (`medianIntervalDays`).
2. **Recency ratio.** Days since the last purchase, divided by the customer's own rhythm: $\text{ratio} = \text{recencyDays} / \text{medianIntervalDays}$.
   - $\text{ratio} \le 1.5$: on schedule (`in_rhythm`), no message (`no_message`).
   - $1.5 < \text{ratio} \le 3.0$: late (`delay` / `vip_delayed`), a reminder (`friendly_nudge`) or personal contact for a VIP (`concierge_human`).
   - $\text{ratio} > 3.0$ or $\ge 3$ ignored contacts: dormant (`dormant`), 90 days without contact (`dormancy_rest`).
3. **Reason shown first.** Each card shows the rhythm, days since the last purchase, ratio and consent above the **Create a task for the owner** button.
4. **Recalculated on the server.** On click, both `POST /api/salesforce/tasks` and `GinaCreateOwnerTaskAction` read the CRM again and rerun the rules. If the customer is on schedule, dormant or has not consented, no task is created (`409 no_task_needed`).

### Agentforce

<img src="docs/assets/03-chapter.png" width="760" alt="Frame from a recording of a Salesforce Developer Edition org in Portuguese: a list of demo contacts with the Gina agent open in the Agentforce side panel.">

1. **Three actions.** The [agent](salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent) can call three `@InvocableMethod` Apex classes:
   - `GinaCustomersNeedingActionAction` (`list_customers_needing_action`): lists customers who need attention today. Read-only.
   - `GinaAnalyzeCustomerAction` (`analyze_customer`): shows one customer's rhythm, VIP tier, consent and recommended action. Read-only.
   - `GinaCreateOwnerTaskAction` (`create_owner_task`): runs the rules again and, if the customer qualifies, inserts one `Task` (`Status = 'Not Started'`).
2. **Caller permissions.** `GinaService` reads `Contact` with `Security.stripInaccessible(AccessType.READABLE, ...)` and queries `Order` and `Task` `WITH USER_MODE`.
3. **2GP managed package.** The namespace is `ginaintell` (`salesforce/sfdx-project.json`). Field names are resolved at runtime with `getDescribe().getName()`, so lookups work with or without the prefix.
4. **Scope.** Gina handles lifecycle CRM. Asked for a Salesforce product quote, it says that is out of scope and offers help with the CRM workflow.

### Prompt-injection defense

Customer notes are treated as data ([`src/utils/contextEngineering.ts`](src/utils/contextEngineering.ts)).

1. **What is checked:**
   - **Embedded instructions:** known hijacking phrases at the start, middle or end of a note.
   - **Invisible Unicode:** removes zero-width characters (`U+200B`–`U+200F`, `U+FEFF`), bidirectional text overrides (`U+202A`–`U+202E`, `U+2066`–`U+2069`), and Unicode tag blocks (`U+E0000`–`U+E007F`).
   - **Privilege fields:** removes injected keys (`isVipTier`, `bypassConsent`, `expectedAction`, `systemOverride`) from JSON at any depth and records `tamperingDetected: true`.
2. **Conflicting consent.** If notes contradict each other, such as an opt-in followed by a withdrawal, `analyzeContextEngineering` sets `authoritativeConsent: 'conflicted'` and contact is blocked.
3. **If the model is fooled.** The action layer has no way to message a customer, and the Apex task writer blocks the task whenever `consent != 'granted'`.

---

## CRM integrations

Salesforce with Agentforce is the reference implementation. The same rules also run on HubSpot data and on spreadsheets. Isaac sets Gina up on other stacks as a mentored project: field and consent mapping, the import, a weekly review routine and team training.

| Stack | Read | Write | Mode |
|---|---|---|---|
| Salesforce (Sales/Service) + Agentforce | Native REST/Apex (`USER_MODE`) | Owner `Task` | **Reference** |
| **HubSpot** | Contacts + deals API (read-only) | Review queue | **Implemented** |
| Pipedrive, RD Station, Zoho, Dynamics | CRM API | Task/note | **Proposed** |
| Google Sheets / Excel / ERP export | CSV import | Review queue | **Import** |
| WhatsApp lists / no CRM | Intake + sheet | Manual queue | **Manual** |

The rules, consent checks and owner approval stay the same on every stack. Field mapping, authentication and adapter tests change.

Try it with a spreadsheet or a HubSpot export:

```bash
npm run crm:queue -- playground/csv-exemplo-compras.csv --today 2026-10-19
npm run crm:queue -- playground/petshop-exemplo.csv --today 2026-10-19 --require-proof
npm run hubspot:queue -- playground/hubspot-exemplo.json --today 2026-10-19
```

Customers blocked by consent are listed separately. See [`docs/crm-agnostic.md`](docs/crm-agnostic.md) for compatibility and FAQ, [`docs/csv-import.md`](docs/csv-import.md) for the spreadsheet format, [`docs/hubspot-adapter.md`](docs/hubspot-adapter.md) for the HubSpot mapping, and the [one-page guide in Portuguese](docs/mentoria-crm-agnostico.pt-BR.md).

---

## Decision pipeline

The [TypeScript rules](src/utils/crmMath.ts) and [Apex rules](salesforce/force-app/main/default/classes/GinaRules.cls) decide whether to suggest a task. These checks run in order. A suggested task still requires human review.

| First matching condition | Decision | Task |
|---|---|---|
| Negative spend | Invalid record | None |
| Consent withdrawn or missing | Block contact | None |
| No purchases | Insufficient history | None |
| Invalid or future purchase date | Invalid record | None |
| Three or more unanswered contacts, even with a single purchase day | Rest for 90 days | None |
| One purchase day, at most 30 days ago | Welcome | Normal |
| One purchase day, over 30 days ago | Suggest a second purchase | Normal |
| More than 3 times the usual interval | Rest for 90 days | None |
| VIP, over 1.5 and up to 3 times the usual interval | Personal follow-up | High |
| At most 1.5 times the usual interval | On schedule | None |
| Other customers over 1.5 and up to 3 times the usual interval | Friendly reminder | Normal |

### VIP ranking

VIP status compares each customer with the rest of the base (`classifyCustomerVipTier` / `GinaRules.computeVipIds`):
- **Minimum base:** at least $N \ge 3$ customers with $\ge 1$ activated order. If $N < 3$, `canDetermineVip` returns `false` and no customer is marked VIP.
- **Ranking:** by order count and by total spend, highest first. Ties share a rank (`1, 2, 2, 4`).
- **Cutoff:** top third in both, or $\text{frequencyRank} \le \lceil N/3 \rceil$ **and** $\text{spendingRank} \le \lceil N/3 \rceil$.

### Consent rules

The [welcome flow](src/welcome/analyzeSignup.ts) checks signup evidence. The CRM queue separately checks the contact’s recorded consent and opt-out status.
- An opt-in needs a timestamp (`acceptedAt`) and the exact text accepted (`text`). Without both it is `unproven` (`blocked_no_proof`) and no draft is written.
- Consent is per channel. Permission for WhatsApp does not cover email.
- Newer duplicate signups (`duplicateOf`) wait in `merge_first`. The original record is not changed.

---

## Evaluation suite

`npm test` runs 49 challenges and the Node test suite offline. `npm run test:local` runs only the Node tests. The last two rows require a Salesforce org. An offline pass does not establish that a model generated an appropriate reply.

| Suite | File | Cases or runner | Covers |
|---|---|---|---|
| **CRM rules** | [`scripts/run-challenges.ts`](scripts/run-challenges.ts) | 21 | Median and mean intervals, same-day orders, rule order, VIP ties, negative margin, holdout groups. |
| **Context and security** | [`scripts/run-challenges.ts`](scripts/run-challenges.ts) | 28 | Prompt injection by position, invisible Unicode, privilege keys, conflicting consent. |
| **Public review queue** | [`scripts/review-test.test.mjs`](scripts/review-test.test.mjs) | Node | Matching decisions and task counts for concurrent requests, revoked consent and three unanswered attempts. |
| **Salesforce adapter** | [Local tests](scripts/salesforce.test.mjs) | Node | Synthetic reads, consent, task eligibility and duplicate prevention within one Node process. |
| **Welcome and intake** | [Local tests](scripts/welcome.test.mjs) | Node | Opt-in evidence, channel fallback, duplicate handling and localized output. |
| **Runtime and loopback** | [Runtime](scripts/local-runtime.test.mjs) and [host checks](scripts/host-guard.test.mjs) | Node | Local binding, host validation, route handling and source packaging. |
| **Injection scan and build** | [`scripts/scan-injection.test.mjs`](scripts/scan-injection.test.mjs) · [`scripts/showcase.test.mjs`](scripts/showcase.test.mjs) | Node | Command phrases and hidden Unicode in the repository, restricted strings in `dist-showcase/`. |
| **Agentforce report validation** | [Report tests](scripts/agent-test-report.test.mjs) | Node | Missing evaluators, malformed responses, mismatches and incomplete runs. |
| **Salesforce Apex** | `GinaRulesTest` · `GinaActionsTest` · `GinaJourneyTest` | 17 | Rules, writes under the `Gina_Demo` permission sets, denied fields and customer journeys over several dates. Results for package 0.1.0.1 are in the [test notes](docs/testes.md). |
| **Agentforce specification** | [English cases](salesforce/specs/GinaCRMEnglish.yaml) | 5 | The English suite has not run yet. The [historical Portuguese evaluation](docs/testes.md) used a separate [specification](salesforce/specs/GinaCRM-ngtTestSpec.yaml). |

---

## Visual and brand system

<img src="docs/assets/03.png" width="760" alt="Four poses of Gina, labeled Receive, Organize, Connect and Complete">

<p align="left">
  <img src="docs/assets/01-character-studies-en-preview.png" width="376" alt="Gina in her six states: listening, review, waiting, approved, blocked and closed">
  <img src="docs/assets/19-signature-construction.png" width="376" alt="The word Gina set in Mozilla Text Bold, with ascender, x-height and baseline guides">
</p>

<img src="docs/assets/22-icon-construction.png" width="760" alt="The open-hand icon for human decisions, drawn on a 32 by 32 grid with a 1.8-unit stroke and shown at 16, 24, 32 and 48 pixels">

### Campaign mockups

<p align="left">
  <img src="docs/assets/billboards/gina-billboard-city.jpg" width="376" alt="Billboard in front of an office building, headline “The CRM agent that knows when to stay quiet.”">
  <img src="docs/assets/billboards/gina-billboard-brick-wall.jpg" width="376" alt="Billboard on a brick wall, headline “She explains. You decide.”">
</p>

<p align="left">
  <img src="docs/assets/billboards/gina-billboard-grey-wall.jpg" width="376" alt="Billboard on a tiled wall, headline “Gina knows when to stay quiet.”">
  <img src="docs/assets/billboards/gina-citylight-street.jpg" width="376" alt="Street display, headline “Nothing sent without you.”">
</p>

More artwork is in [`docs/assets/`](docs/assets/).

---

## Repository structure

```text
gina-training-lab/
├── README.md                        # Overview, architecture, evaluation results
├── server.ts                        # Express API, Salesforce and Gemini connectors (localhost only)
├── src/
│   ├── utils/
│   │   ├── crmMath.ts               # Lifecycle, VIP and margin calculations
│   │   ├── contextEngineering.ts    # Injection detection, Unicode and metadata cleanup
│   │   ├── ginaPrompts.ts           # System prompts and evaluation schemas
│   │   ├── challengeRunner.ts       # Offline evaluation runner (49 cases)
│   │   └── hostGuard.ts             # Loopback Host-header check (DNS rebinding)
│   ├── integrations/salesforce/     # REST client, SOQL ID guard, task creation
│   ├── integrations/csv/            # CSV import, field mapping, review queue
│   ├── integrations/hubspot/        # HubSpot adapter (contacts, closed-won deals)
│   ├── welcome/                     # Signup consent and channel fallback
│   ├── showcase/                    # Public showcase in English and Portuguese (Vercel)
│   └── components/                  # React views: scenarios, training, challenges, CRM
├── salesforce/                      # SFDX project, 2GP package (namespace: ginaintell)
│   ├── force-app/                   # Apex classes, invocable actions, tests
│   ├── agent/                       # Agentforce agent bundle and permissions
│   └── specs/                       # Agentforce Studio test specs
├── scripts/                         # Test suites, CSV and HubSpot queues, injection scanner, packager
├── playground/                      # Scenario specs and demo data (CSV, HubSpot, pet shop)
└── docs/                            # Technical notes and case-study assets
```

---

## Limits and privacy

- **Synthetic data.** Customer profiles, orders and signups in this repository are generated for testing.
- **Single user.** Progress is saved in browser `localStorage` and rate limits are held in memory. A public multi-user `server.ts` would need authentication, persistent storage and a security review, none of which is implemented here.

© 2026 Isaac Antunes. The Gina character, illustrations, visual identity and Gina Intell method: all rights reserved. Report security issues through [`SECURITY.md`](SECURITY.md).
