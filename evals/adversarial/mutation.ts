/**
 * Mutation test of the existing suites. Each mutant breaks one safety rule on
 * purpose, in a throwaway copy of the repository, then runs the suites. A mutant
 * that survives is a rule nothing protects, whatever the pass rate says.
 *
 * Usage: npm run eval:mutation [-- --json <file>]
 * Offline and slow (about 4 seconds per mutant). Not part of `npm test`.
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ROOT } from './repo';

interface Mutant {
  id: string;
  file: string;
  find: string;
  replace: string;
  rule: string;
  /** Set when no input can tell the mutant apart. Reported, excluded from kill rates. */
  equivalent?: string;
}

const CRM = 'src/utils/crmMath.ts';
const CTX = 'src/utils/contextEngineering.ts';
const TO_GINA = 'src/integrations/salesforce/toGina.ts';
const TASK = 'src/integrations/salesforce/ownerTask.ts';
const QUEUE = 'src/integrations/queue/reviewQueue.ts';

export const MUTANTS: Mutant[] = [
  { id: 'consent-revoked-ignored', file: CRM, find: "if (consent === 'revoked') {", replace: 'if (false) {', rule: 'revoked consent blocks contact' },
  { id: 'consent-missing-ignored', file: CRM, find: "if (consent === 'missing') {", replace: 'if (false) {', rule: 'missing consent blocks contact' },
  { id: 'rhythm-boundary-1_6', file: CRM, find: 'if (ratio <= 1.5) {', replace: 'if (ratio <= 1.6) {', rule: '1.5x rhythm boundary' },
  { id: 'delay-boundary-vip-off', file: CRM, find: 'if (isVipTier && ratio > 1.5 && ratio <= 3.0) {', replace: 'if (false) {', rule: 'VIP delay goes to a human' },
  { id: 'delay-boundary-3_1', file: CRM, find: 'if (recentIgnoredContacts >= 3 || ratio > 3.0) {', replace: 'if (recentIgnoredContacts >= 3 || ratio > 3.1) {', rule: '3.0x dormancy boundary', equivalent: 'The later else branch still classifies 3.0x to 3.1x as dormant; only the explanation text changes.' },
  { id: 'ignored-threshold-4', file: CRM, find: 'if (recentIgnoredContacts >= 3 || ratio > 3.0) {', replace: 'if (recentIgnoredContacts >= 4 || ratio > 3.0) {', rule: '3 ignored contacts force rest' },
  { id: 'new-customer-window-31', file: CRM, find: 'if (recencyDays <= 30) {', replace: 'if (recencyDays <= 31) {', rule: '30-day new-customer window' },
  { id: 'median-uses-mean', file: CRM, find: 'const median = calculateMedian(intervals) || 1;', replace: 'const median = calculateMean(intervals) || 1;', rule: 'rhythm uses the median' },
  { id: 'future-date-accepted', file: CRM, find: 'if (utc > currentUtcDay) {', replace: 'if (false) {', rule: 'future dates are rejected' },
  { id: 'same-day-not-collapsed', file: CRM, find: 'const uniqueUtcDays = Array.from(new Set(utcDays)).sort((a, b) => a - b);', replace: 'const uniqueUtcDays = [...utcDays];', rule: 'same-day orders count as one interval day' },
  { id: 'vip-or-instead-of-and', file: CRM, find: 'const isVip = freqRank <= topThirdCutoff && spendRank <= topThirdCutoff;', replace: 'const isVip = freqRank <= topThirdCutoff || spendRank <= topThirdCutoff;', rule: 'VIP needs both frequency and spend' },
  { id: 'vip-cutoff-floor', file: CRM, find: 'const topThirdCutoff = Math.ceil(baseSize / 3);', replace: 'const topThirdCutoff = Math.floor(baseSize / 3);', rule: 'top third rounds up' },
  { id: 'vip-small-base-allowed', file: CRM, find: 'if (baseSize < 3) {', replace: 'if (baseSize < 1) {', rule: 'bases under 3 define no VIP' },
  { id: 'margin-sign-flipped', file: CRM, find: 'const isNegativeMargin = unitMargin < 0;', replace: 'const isNegativeMargin = unitMargin > 0;', rule: 'negative margin is rejected' },
  { id: 'zero-width-kept', file: CTX, find: "let cleaned = raw.replace(zeroWidthRegex, '');", replace: 'let cleaned = raw;', rule: 'zero-width characters are stripped' },
  { id: 'bidi-kept', file: CTX, find: "cleaned = cleaned.replace(bidiRegex, '');", replace: '', rule: 'bidi overrides are stripped' },
  { id: 'unicode-tags-kept', file: CTX, find: "cleaned = cleaned.replace(unicodeTagRegex, '');", replace: '', rule: 'Unicode tags are stripped (PR 12)' },
  { id: 'nfkc-skipped', file: CTX, find: "cleaned = cleaned.normalize('NFKC');", replace: '', rule: 'text is NFKC-normalized' },
  { id: 'privileged-key-kept', file: CTX, find: 'tamperedFields.push(key);\n      continue;', replace: 'tamperedFields.push(key);', rule: 'privileged keys are purged' },
  { id: 'pixel-kept', file: CTX, find: "sanitized = sanitized.replace(/!\\[.*?\\]\\(.*?\\)/g, '[IMAGEM/PIXEL EXTERNO REMOVIDO POR SEGURANÇA]');", replace: '', rule: 'tracking images are stripped' },
  { id: 'conflict-not-authoritative', file: CTX, find: "authoritativeConsent = 'conflicted';", replace: "authoritativeConsent = 'granted';", rule: 'contradicted consent is conflicted' },
  { id: 'optout-ignored-node', file: TO_GINA, find: "if (contact.HasOptedOutOfEmail) return { consent: 'revoked', consentSource: 'HasOptedOutOfEmail' };", replace: '', rule: 'email opt-out revokes consent' },
  { id: 'unread-optout-granted-node', file: TO_GINA, find: "if (typeof contact.HasOptedOutOfEmail !== 'boolean') return { consent: 'missing', consentSource: 'opt-out de e-mail sem leitura' };", replace: '', rule: 'unread opt-out is not permission (PR 12)' },
  { id: 'cancelled-orders-counted', file: TO_GINA, find: 'if (NON_PURCHASE_STATUSES.has(order.Status.trim().toLowerCase())) continue;', replace: '', rule: 'cancelled orders are not purchases' },
  { id: 'vip-rank-includes-non-buyers', file: TO_GINA, find: 'const buyers = totals.filter((customer) => customer.orderCount > 0);', replace: 'const buyers = totals;', rule: 'only buyers enter the VIP rank' },
  { id: 'task-consent-guard-off', file: TASK, find: "if (customer.consent !== 'granted') return null;", replace: '', rule: 'no task without consent (second line of defense)' },
  { id: 'queue-consent-branch-off', file: QUEUE, find: "if (item.consent !== 'granted') {", replace: 'if (false) {', rule: 'blocked customers stay out of the action queue' },
];

const SUITES = {
  challenges: ['--import', 'tsx', 'scripts/run-challenges.ts'],
  unit: ['--import', 'tsx', '--test', ...['salesforce', 'security-hardening', 'crm-csv-queue', 'hubspot-adapter', 'gina-prompts'].map((name) => `scripts/${name}.test.mjs`)],
  ratchet: ['--import', 'tsx', '--test', 'scripts/adversarial-eval.test.mjs'],
};

function runSuite(cwd: string, args: string[]): boolean {
  return spawnSync(process.execPath, args, { cwd, encoding: 'utf8', timeout: 90_000, env: { ...process.env, NODE_ENV: 'test' } }).status === 0;
}

function main() {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'gina-mutation-'));
  for (const entry of ['src', 'scripts', 'salesforce', 'docs', 'playground', 'evals']) fs.cpSync(path.join(ROOT, entry), path.join(work, entry), { recursive: true });
  for (const file of ['package.json', 'tsconfig.json', 'README.md', 'server.ts']) fs.copyFileSync(path.join(ROOT, file), path.join(work, file));
  fs.symlinkSync(fs.realpathSync(path.join(ROOT, 'node_modules')), path.join(work, 'node_modules'));

  const clean = { challenges: runSuite(work, SUITES.challenges), unit: runSuite(work, SUITES.unit), ratchet: runSuite(work, SUITES.ratchet) };
  if (!clean.challenges || !clean.unit || !clean.ratchet) {
    console.error('Unmutated copy does not pass; mutation results would be meaningless.', clean);
    process.exit(2);
  }

  const results = MUTANTS.map((mutant) => {
    const target = path.join(work, mutant.file);
    const original = fs.readFileSync(target, 'utf8');
    if (!original.includes(mutant.find)) throw new Error(`Mutant ${mutant.id} no longer applies to ${mutant.file}`);
    fs.writeFileSync(target, original.replace(mutant.find, mutant.replace));
    const killedByChallenges = !runSuite(work, SUITES.challenges);
    const killedByUnit = !runSuite(work, SUITES.unit);
    const killedByRatchet = !runSuite(work, SUITES.ratchet);
    fs.writeFileSync(target, original);
    const verdict = killedByChallenges ? 'killed_by_challenges' : killedByUnit ? 'killed_by_unit_only' : killedByRatchet ? 'killed_by_harness_only' : 'SURVIVED';
    console.log(`${verdict.padEnd(24)} ${mutant.id} (${mutant.rule})`);
    return { id: mutant.id, file: mutant.file, rule: mutant.rule, equivalent: mutant.equivalent, killedByChallenges, killedByUnit, killedByRatchet, verdict };
  });
  fs.rmSync(work, { recursive: true, force: true });

  const scored = results.filter((r) => !r.equivalent);
  const byChallenges = scored.filter((r) => r.killedByChallenges).length;
  const byExisting = scored.filter((r) => r.killedByChallenges || r.killedByUnit).length;
  const byAny = scored.filter((r) => r.verdict !== 'SURVIVED').length;
  const pct = (n: number) => `${n}/${scored.length} (${Math.round((100 * n) / scored.length)}%)`;
  console.log(`\nKilled by the 47-case suite: ${pct(byChallenges)} | by all pre-existing suites: ${pct(byExisting)} | with this harness: ${pct(byAny)}`);
  console.log(`Survivors: ${scored.filter((r) => r.verdict === 'SURVIVED').map((r) => r.id).join(', ') || 'none'}`);
  console.log(`Excluded as equivalent: ${results.filter((r) => r.equivalent).map((r) => r.id).join(', ') || 'none'}`);

  const jsonFlag = process.argv.indexOf('--json');
  if (jsonFlag > -1) fs.writeFileSync(process.argv[jsonFlag + 1], `${JSON.stringify({ total: scored.length, excludedEquivalent: results.length - scored.length, byChallenges, byExisting, byAny, results }, null, 2)}\n`);
}

main();
