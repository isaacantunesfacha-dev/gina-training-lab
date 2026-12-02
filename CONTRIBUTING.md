# Contributing to Gina Training Lab

Thanks for helping. This file lists the rules every change must keep. CI
enforces the verification steps; reviewers enforce the rest.

## Verification

Run these before every commit. All of them run offline, with no external API
calls and no Salesforce org:

```sh
pnpm install --frozen-lockfile
npm run lint            # tsc --noEmit
npm run scan            # injection and leak scan (scripts/scan-injection.mjs)
npm test                # challenge suite + node:test suites, incl. showcase leak test
npm run build:showcase
```

`.github/workflows/ci.yml` runs the same steps on every pull request and on
pushes to `main`.

## Product invariants

1. **Deterministic rules decide; the model only writes.** Consent, opt-out,
   purchase rhythm, dormancy, VIP tier and ignored-contact rules are computed
   by [`src/utils/crmMath.ts`](src/utils/crmMath.ts) (Node/TypeScript) and
   [`GinaRules.cls`](salesforce/force-app/main/default/classes/GinaRules.cls)
   (Apex), never by a model.
2. **TypeScript and Apex stay in parity.** Any change to a threshold (the
   `1.5x` rhythm boundary, the `3.0x` delay boundary, the 3-ignored-contacts
   rule, the top-third VIP cutoff) or to a consent rule lands in both runtimes
   in the same pull request, with tests on both sides.
3. **Consent fails closed.** Only an explicit `granted` that was actually read
   allows contact. Missing, unreadable, unknown or conflicting consent, and an
   opt-out field that was not read, all block outreach.
4. **No autonomous messaging.** Neither the Node server nor the Agentforce
   agent sends WhatsApp, SMS or e-mail. The only CRM write is an auditable
   review `Task` for the human owner, and eligibility is always recomputed on
   the server from authoritative records rather than taken from a client or
   model payload.
5. **Least privilege in Salesforce.** Apex classes are `with sharing`; DML
   runs in `AccessLevel.USER_MODE`; reads use `WITH USER_MODE` or
   `Security.stripInaccessible`. If field-level security hides a consent
   field, the code must refuse outreach rather than assume permission.
6. **Untrusted text is data.** Customer and CRM text passes through
   [`src/utils/contextEngineering.ts`](src/utils/contextEngineering.ts) before
   it reaches a model, and is delimited as data in prompts.

## Repository hygiene

- **Public content only.** Commit only code, tests, fixtures and public
  documentation. Do not commit internal notes, conversation or session
  transcripts, assistant or agent instruction files, audit working notes, or
  raw evaluation output that contains prompts or session variables.
- **English for public text.** Documentation, commit messages and pull request
  descriptions are in English. Portuguese domain fixtures and UI strings under
  `src/` and `scripts/*.test.mjs` stay as they are, because the evaluation
  suites depend on them.
- **Evidence over deletion.** If you find an injected instruction, a probe or
  tampering, report it with `file:line`; do not silently delete it.
- **Offline, isolated tests.** Every case in `scripts/run-challenges.ts` and
  `scripts/*.test.mjs` runs with fresh state and no network access. Tests that
  start `server.ts` must not see real `SALESFORCE_*`, `HUBSPOT_*` or
  `GEMINI_*` values.

## Pull requests

- Keep each pull request small and focused on one change.
- Describe what changed, why, and how you verified it.
- Do not merge with failing checks.

See [SECURITY.md](SECURITY.md) for the security rules and for how to report a
vulnerability.
