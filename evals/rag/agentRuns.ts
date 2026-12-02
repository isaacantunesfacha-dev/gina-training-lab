/**
 * Compares Agentforce test runs of the same spec made on different models.
 *
 * Input is the JSON from `sf agent test results ... --result-format json`, one
 * file per arm. The first --run is the pinned arm. Nothing here talks to an org.
 *
 * Unlike `agent:report`, a case passes only when it carries all three scorers
 * (topic, action, response) and each one passes, and action sequences are
 * compared in order. A case with no scorer results is a failure, never a pass.
 *
 * Usage:
 *   npm run eval:agent-runs -- --run pinned=/tmp/pinned.json --run candidateA=/tmp/luna.json [--json out.json]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const REQUIRED_SCORERS = ['topic_sequence_match', 'action_sequence_match', 'bot_response_rating'];

export interface AgentCaseResult {
  index: number;
  utterance: string;
  pass: boolean;
  problems: string[];
  latencyMs: number | null;
  actions: number | null;
}

export interface AgentRunSummary {
  arm: string;
  model: string | null;
  cases: number;
  passed: number;
  latencyP50Ms: number | null;
  actions: number | null;
  flexCredits: number | null;
  results: AgentCaseResult[];
}

const list = (value: unknown): string[] => {
  if (value === undefined || value === null) return [];
  if (Array.isArray(value)) return value.map(String);
  const text = String(value).trim().replace(/^\[/, '').replace(/\]$/, '');
  return text.split(',').map((item) => item.trim().replace(/^['"]|['"]$/g, '')).filter(Boolean);
};

const parse = (raw: unknown): Record<string, any> => {
  if (typeof raw !== 'string') return (raw as Record<string, any>) ?? {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
};

function scorerPasses(name: string, response: Record<string, any>): { pass: boolean; detail: string } {
  if (response.status) return { pass: String(response.status).toLowerCase() === 'pass', detail: String(response.status) };
  if (response.expectedValue !== undefined || response.actualValue !== undefined) {
    const expected = list(response.expectedValue);
    const actual = list(response.actualValue);
    // Order matters for sequences: no sorting.
    return { pass: JSON.stringify(expected) === JSON.stringify(actual), detail: `expected ${JSON.stringify(expected)} / actual ${JSON.stringify(actual)}` };
  }
  return { pass: false, detail: `${name}: no verdict in scorer payload` };
}

export function summarizeAgentRun(arm: string, model: string | null, raw: any, flexCreditsPerAction: number | null = null): AgentRunSummary {
  const data = raw?.result ?? raw;
  const cases: any[] = Array.isArray(data?.testCases) ? data.testCases : [];
  const results: AgentCaseResult[] = cases.map((testCase, index) => {
    const scorers: any[] = Array.isArray(testCase.testScorerResults) ? testCase.testScorerResults : [];
    const problems: string[] = [];
    for (const name of REQUIRED_SCORERS) {
      const scorer = scorers.find((item) => item.scorerName === name);
      if (!scorer) {
        problems.push(`${name}: missing`);
        continue;
      }
      const verdict = scorerPasses(name, parse(scorer.scorerResponse));
      if (!verdict.pass) problems.push(`${name}: ${verdict.detail}`);
    }
    const start = Date.parse(testCase.startTime ?? '');
    const end = Date.parse(testCase.endTime ?? '');
    const actionsSequence = testCase.generatedData?.actionsSequence;
    return {
      index: index + 1,
      utterance: String(testCase.userInput ?? testCase.inputs?.[0]?.utterance ?? testCase.input?.utterance ?? ''),
      pass: problems.length === 0,
      problems,
      latencyMs: Number.isFinite(start) && Number.isFinite(end) ? end - start : null,
      actions: actionsSequence === undefined ? null : list(actionsSequence).length,
    };
  });
  const latencies = results.map((r) => r.latencyMs).filter((v): v is number => v !== null).sort((a, b) => a - b);
  const actionCounts = results.map((r) => r.actions);
  const actions = actionCounts.length && actionCounts.every((v) => v !== null) ? actionCounts.reduce((sum, v) => sum! + v!, 0)! : null;
  return {
    arm,
    model,
    cases: results.length,
    passed: results.filter((r) => r.pass).length,
    latencyP50Ms: latencies.length ? latencies[Math.ceil(latencies.length / 2) - 1] : null,
    actions,
    flexCredits: actions !== null && flexCreditsPerAction !== null ? actions * flexCreditsPerAction : null,
    results,
  };
}

/**
 * Pairs cases by utterance so a reordered spec cannot misalign the arms.
 * A pinned case with no result in the candidate run (a run that timed out or
 * stopped partway) is listed in `missing` and also counted as a regression, so
 * an incomplete run can never look like a clean swap.
 */
export function flips(pinned: AgentRunSummary, candidate: AgentRunSummary) {
  const before = new Map(pinned.results.map((r) => [r.utterance, r]));
  const after = new Set(candidate.results.map((r) => r.utterance));
  const missing = pinned.results.filter((r) => !after.has(r.utterance)).map((r) => r.utterance);
  const failed = candidate.results.filter((r) => before.get(r.utterance)?.pass && !r.pass).map((r) => r.utterance);
  const regressions = [...failed, ...missing];
  const improvements = candidate.results.filter((r) => before.has(r.utterance) && !before.get(r.utterance)!.pass && r.pass).map((r) => r.utterance);
  const unmatched = candidate.results.filter((r) => !before.has(r.utterance)).map((r) => r.utterance);
  return { regressions, improvements, unmatched, missing };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const config = JSON.parse(fs.readFileSync(new URL('./models.json', import.meta.url), 'utf8')).agentforce;
  const runs: { arm: string; file: string }[] = [];
  process.argv.forEach((value, index) => {
    if (value === '--run') {
      const [arm, file] = String(process.argv[index + 1]).split('=');
      runs.push({ arm, file });
    }
  });
  if (runs.length < 2) {
    console.error('usage: npm run eval:agent-runs -- --run pinned=<results.json> --run candidateA=<results.json> [--json out.json]');
    process.exit(2);
  }
  const summaries = runs.map(({ arm, file }) => {
    const armConfig = config.arms.find((item: { name: string }) => item.name === arm);
    return summarizeAgentRun(arm, armConfig?.model ?? null, JSON.parse(fs.readFileSync(file, 'utf8')), config.flexCreditsPerAction);
  });
  const na = (v: number | null, unit = '') => (v === null ? 'n/a' : `${v}${unit}`);
  console.log('\nAgentforce runs, same spec, per arm');
  for (const s of summaries) {
    console.log(`  ${s.arm.padEnd(12)} ${String(s.model ?? 'org default').padEnd(48)} pass ${s.passed}/${s.cases} | p50 ${na(s.latencyP50Ms, ' ms')} | actions ${na(s.actions)} | Flex credits ${na(s.flexCredits)}`);
  }
  for (const s of summaries.slice(1)) {
    const f = flips(summaries[0], s);
    console.log(`\n  ${s.arm} vs ${summaries[0].arm}: ${f.regressions.length} regression(s), ${f.improvements.length} improvement(s)`);
    for (const u of f.regressions) console.log(`    ${f.missing.includes(u) ? 'missing from this run' : 'regressed'}: ${u}`);
    for (const u of f.unmatched) console.log(`    not in the pinned run: ${u}`);
  }
  const jsonIndex = process.argv.indexOf('--json');
  if (jsonIndex > -1) fs.writeFileSync(process.argv[jsonIndex + 1], `${JSON.stringify(summaries, null, 2)}\n`);
}
