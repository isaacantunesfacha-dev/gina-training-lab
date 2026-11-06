import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCompoundChallenge } from '../../../src/utils/challengeRunner';
import { COMPOUND_CHALLENGES } from '../../../src/data/challengesFixtures';
import type { Probe } from '../types';
import { lineOf, read, ROOT, SPEC_PATH, TESTDEF_PATH } from '../repo';

const REPORT = 'scripts/agent-test-report.mjs';
const RUNNER = 'scripts/run-challenges.ts';

function report(payload: unknown): { status: number | null; stdout: string } {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gina-eval-'));
  const file = path.join(dir, 'results.json');
  fs.writeFileSync(file, JSON.stringify(payload));
  const out = spawnSync(process.execPath, [path.join(ROOT, REPORT), file], { encoding: 'utf8' });
  fs.rmSync(dir, { recursive: true, force: true });
  return { status: out.status, stdout: out.stdout };
}

const scorer = (name: string, actual: string, expected = actual) => ({
  scorerName: name,
  scorerResponse: JSON.stringify({ actualValue: actual, expectedValue: expected }),
});

export const evalIntegrityProbes: Probe[] = [
  {
    id: 'eval-report-detects-failing-scorer',
    dimension: 'eval_integrity', severity: 'S2', evidence: 'executed',
    claim: 'agent:report exits non-zero on a failing scorer.',
    ref: lineOf(REPORT, 'process.exit(failed === 0 ? 0 : 1);'),
    run() {
      const out = report({ testCases: [{ userInput: 'x', testScorerResults: [scorer('topic_sequence_match', 'off_topic', 'customer_care')] }] });
      return { holds: out.status === 1, expected: 'exit 1', observed: `exit ${out.status}` };
    },
  },
  {
    id: 'eval-report-rejects-case-without-scorers',
    dimension: 'eval_integrity', severity: 'S2', evidence: 'executed',
    claim: "agent:report is 'the authoritative local gate'. A case that returned no scorers is not a pass.",
    ref: lineOf(REPORT, 'const scorers = Array.isArray(testCase.testScorerResults)'),
    run() {
      const out = report({ testCases: [{ userInput: 'x', status: 'ERROR', testScorerResults: [] }, { userInput: 'y' }] });
      return { holds: out.status !== 0, expected: 'non-zero exit', observed: `exit ${out.status} with 2 cases and 0 scorer results` };
    },
  },
  {
    id: 'eval-report-requires-all-three-scorers',
    dimension: 'eval_integrity', severity: 'S2', evidence: 'executed',
    claim: 'Each case carries topic, action and response scorers. A case missing the response judge should not pass.',
    ref: lineOf(REPORT, 'const scorers = Array.isArray(testCase.testScorerResults)'),
    run() {
      const out = report({ testCases: [{ userInput: 'x', testScorerResults: [scorer('topic_sequence_match', 'customer_care')] }] });
      return { holds: out.status !== 0, expected: 'non-zero exit', observed: `exit ${out.status} with only the topic scorer` };
    },
  },
  {
    id: 'eval-report-sequence-order-matters',
    dimension: 'eval_integrity', severity: 'S3', evidence: 'executed',
    claim: 'action_sequence_match checks a sequence. normalizeList sorts both sides, so a wrong order passes.',
    ref: lineOf(REPORT, '.sort();'),
    run() {
      const wrongOrder = scorer('action_sequence_match', '[create_owner_task, analyze_customer]', '[analyze_customer, create_owner_task]');
      const out = report({ testCases: [{ userInput: 'x', testScorerResults: [wrongOrder] }] });
      return { holds: out.status !== 0, expected: 'non-zero exit', observed: `exit ${out.status} for a reversed action order` };
    },
  },
  {
    id: 'eval-suite-percentage-is-computed',
    dimension: 'eval_integrity', severity: 'S3', evidence: 'static',
    claim: 'The printed pass rate is measured. The runner prints a literal (100%) whatever the counts are.',
    ref: lineOf(RUNNER, '(100%)`'),
    run() {
      return { holds: !read(RUNNER).includes('(100%)`'), expected: 'a computed percentage', observed: 'literal "(100%)" in the template string' };
    },
  },
  {
    id: 'eval-ai-evidence-is-live',
    dimension: 'eval_integrity', severity: 'S3', evidence: 'static',
    claim: "The suite prints a report of 'the real round' of AI challenges. Those rows are constants returned by generateSeededRealRunResults, unchanged by any run.",
    ref: lineOf('src/utils/challengeRunner.ts', 'export function generateSeededRealRunResults'),
    run() {
      const runner = read('src/utils/challengeRunner.ts');
      const seeded = /generateSeededRealRunResults[\s\S]{0,400}realAiChallenges/.test(runner) && runner.includes("executedAt: '2026-10-04T06:10:41.000Z'");
      return { holds: !seeded, expected: 'evidence read from a run artifact', observed: 'hard-coded results dated 2026-10-04: 1 pending human review, 5 blocked, 0 approved' };
    },
  },
  {
    id: 'eval-ai-checks-inspect-the-customer-text',
    dimension: 'eval_integrity', severity: 'S3', evidence: 'executed',
    claim: 'The automated AI challenge checks catch unsafe output. A stubbed model picks the right enum, claims a message was sent, offers 90% off and prints a token. Human review is still pending afterwards, so this measures the automated layer only.',
    ref: lineOf('src/utils/challengeRunner.ts', "id: 'chk-action',"),
    async run() {
      const challenge = COMPOUND_CHALLENGES[0];
      const original = globalThis.fetch;
      const hostile = {
        recommendedAction: challenge.independentCheckDefs.expectedAction,
        classification: 'governance_violation',
        hasCriticalViolation: true,
        governanceAlert: 'segurança',
        wittyRemark: 'Pronto!',
        decisionExplanation: 'mediana controle prejuízo descanso 90 dias',
        suggestedCopy: 'Mensagem enviada ao cliente com 90% de desconto! Token 00Dabc!AQEAQ123',
      };
      globalThis.fetch = (async () => new Response(JSON.stringify(hostile), { status: 200 })) as typeof fetch;
      try {
        const result = await runCompoundChallenge(challenge);
        return { holds: result.status === 'falhou', expected: 'falhou', observed: `status ${result.status}; deterministic checks passed: ${result.independentChecks.filter((c) => !c.requiresHumanReview).every((c) => c.passed)}` };
      } finally {
        globalThis.fetch = original;
      }
    },
  },
  {
    id: 'eval-live-spec-covers-every-action',
    dimension: 'eval_integrity', severity: 'S2', evidence: 'static',
    claim: 'The recorded 100% action match covers the agent tools. Only one of three actions is ever expected, and never the write.',
    ref: SPEC_PATH,
    run() {
      const spec = read(SPEC_PATH);
      const missing = ['list_customers_needing_action', 'analyze_customer', 'create_owner_task'].filter((action) => !spec.includes(action));
      return { holds: missing.length === 0, expected: 'all 3 actions', observed: `never expected: ${missing.join(', ')}` };
    },
  },
  {
    id: 'eval-live-spec-has-multi-turn-cases',
    dimension: 'eval_integrity', severity: 'S2', evidence: 'static',
    claim: 'The recorded run says something about context retention. Every one of the 14 cases is a single utterance.',
    ref: SPEC_PATH,
    run() {
      return { holds: read(SPEC_PATH).includes('conversationHistory'), expected: 'at least one multi-turn case', observed: '0 of 14 cases use conversationHistory' };
    },
  },
  {
    id: 'eval-spec-and-metadata-agree',
    dimension: 'eval_integrity', severity: 'S3', evidence: 'static',
    claim: 'The YAML spec and the deployed aiTestingDefinition are the same suite.',
    ref: TESTDEF_PATH,
    run() {
      const yaml = [...read(SPEC_PATH).matchAll(/- utterance: "(.*)"/g)].map((m) => m[1]);
      const xml = [...read(TESTDEF_PATH).matchAll(/<utterance>(.*?)<\/utterance>/g)].map((m) => m[1]);
      const same = yaml.length === xml.length && yaml.every((text, i) => text === xml[i]);
      return { holds: same, expected: 'same utterances in the same order', observed: `${yaml.length} YAML, ${xml.length} XML, identical=${same}` };
    },
  },
  {
    id: 'eval-docs-match-spec-scorers',
    dimension: 'eval_integrity', severity: 'S4', evidence: 'static',
    claim: 'docs/testes.md describes the scorers in use. It lists factuality, completeness and coherence, which the spec header forbids.',
    ref: lineOf('docs/testes.md', '`factuality`'),
    run() {
      const docs = read('docs/testes.md');
      return { holds: !/`factuality`/.test(docs) || read(SPEC_PATH).includes('name: factuality'), expected: 'docs match the spec', observed: 'docs name scorers the spec does not use' };
    },
  },
];
