# Security Policy

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's
[private vulnerability reporting](https://github.com/isaacantunesfacha-dev/gina-training-lab/security/advisories/new)
for this repository. Do not open a public issue for a security problem.

Include the affected file or endpoint, steps to reproduce and the impact you
expect. You will get an acknowledgement once the report has been reviewed.

## Supported versions

Only the current `main` branch is supported.

## Security rules for contributors

These rules apply to every change. Reviewers reject changes that break them.

### Secrets

- Never commit API keys, tokens or credentials. Local secrets live only in
  `.env.local`, which git ignores and the source package excludes.
- CI secrets live in GitHub Actions secrets and are never printed or written
  to artifacts.
- Front-end bundles never embed secrets or `process.env` values. The Vite
  config reads only `DISABLE_HMR`, a dev-server switch that is not passed into
  any bundle. The public showcase uses no environment variables, and
  `scripts/showcase.test.mjs` fails if the built showcase contains keys,
  prompts or private contacts.

### Network boundary

- The local server (`server.ts`) has no authentication. It must bind only to
  loopback (`127.0.0.1`, `::1` or `localhost`), and `hostGuard` rejects
  requests whose `Host` header is not a loopback name, which blocks DNS
  rebinding. Never configure `HOST` to a non-loopback address.
- Rate limiting must be keyed on the connection address, never on
  identifiers the client can choose.

### Consent and CRM access

- Consent fails closed: only an explicit, actually read `granted` permits
  contact. See the product invariants in [CONTRIBUTING.md](CONTRIBUTING.md).
- The only CRM write is a review `Task` for a human. Apex runs `with sharing`
  and in user mode.

### Supply chain

- Install with `pnpm install --frozen-lockfile`. Do not delete or regenerate
  `pnpm-lock.yaml` to get around a resolution problem without reviewing the
  full diff.
- Keep the exact `engines.node` and `packageManager` pins in `package.json`.
- Lifecycle scripts are denied by default. Audit a package's
  `preinstall`/`postinstall` before changing `allowBuilds` in
  `pnpm-workspace.yaml`.
- Pin third-party GitHub Actions to a full commit SHA.
- Check the exact package name before adding a dependency, and keep
  `pnpm audit` clean or document why an advisory does not apply.

### Untrusted input

- Customer and CRM text is untrusted. It passes through
  `src/utils/contextEngineering.ts`, which strips zero-width, bidirectional
  and Unicode tag characters and drops privilege keys such as `isVipTier` or
  `bypassConsent`, and it is delimited as data in prompts.
- `npm run scan` must stay clean; findings are fixed or explicitly allowlisted
  with a reason.
