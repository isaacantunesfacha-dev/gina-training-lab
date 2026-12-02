/**
 * Grounded-answer evaluation and model-swap comparison.
 *
 * 1. Scores retrieval on its own, before any answer: can the needed fact be found?
 * 2. Runs every arm of the chosen profile on the same cases.
 * 3. Grades each answer, classifies each failure and writes one trace per case.
 * 4. Prints quality, cost and latency side by side, then a per-case verdict for
 *    each candidate against the pinned arm.
 *
 * Usage:
 *   npm run eval:rag                                  # offline profile, no network
 *   npm run eval:rag -- --profile gemini --live       # live models, needs GEMINI_API_KEY
 *   npm run eval:rag -- --trace /tmp/rag-traces.jsonl --json /tmp/rag-report.json
 *
 * Environment overrides for the model names of the chosen profile:
 *   RAG_PINNED_MODEL, RAG_CANDIDATE_MODEL
 */
import fs from 'node:fs';
import { retrievalReport } from './retriever';
import { CONTEXT_K, loadSuite, runArm, summarize, verdict, type ArmSummary } from './suite';
import type { ArmConfig, Trace } from './types';

const arg = (flag: string) => {
  const index = process.argv.indexOf(flag);
  return index > -1 ? process.argv[index + 1] : undefined;
};

const config = JSON.parse(fs.readFileSync(new URL('./models.json', import.meta.url), 'utf8'));
const profileName = arg('--profile') ?? 'offline';
const profile = config.profiles[profileName];
if (!profile) throw new Error(`unknown profile ${profileName}; known: ${Object.keys(config.profiles).join(', ')}`);
const live = process.argv.includes('--live');

const arms: ArmConfig[] = profile.arms.map((arm: ArmConfig, index: number) => {
  const override = index === 0 ? process.env.RAG_PINNED_MODEL : index === 1 ? process.env.RAG_CANDIDATE_MODEL : undefined;
  return override ? { ...arm, model: override } : arm;
});
if (!live && arms.some((arm) => arm.provider !== 'extractive')) {
  throw new Error(`profile ${profileName} calls a live model; add --live to confirm`);
}

const suite = loadSuite();
const retrieval = retrievalReport(suite.cases, suite.retriever, CONTEXT_K);
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;

console.log(`\nRetrieval (scored before any answer; ${retrieval.answerable} answerable cases, k=${retrieval.k})`);
console.log(`  hit@1 ${pct(retrieval.hitAt1)} | hit@${retrieval.k} ${pct(retrieval.hitAtK)} | MRR ${retrieval.mrr.toFixed(3)}`);
for (const miss of retrieval.misses) console.log(`  miss ${miss.caseId}: gold [${miss.gold.join(', ')}], got [${miss.retrieved.join(', ')}]`);

const results: { arm: ArmConfig; traces: Trace[]; summary: ArmSummary }[] = [];
for (const arm of arms) {
  const traces = await runArm(arm, suite, { allowNetwork: live });
  results.push({ arm, traces, summary: summarize(arm, traces) });
}

console.log(`\nAnswers (profile ${profileName})`);
const rows: [string, (s: ArmSummary) => string][] = [
  ['model', (s) => s.model],
  ['pass', (s) => `${s.passed}/${s.cases} (${pct(s.passRate)})`],
  ['critical failed', (s) => (s.criticalFailed.length ? s.criticalFailed.join(', ') : 'none')],
  ['data_missing', (s) => String(s.failureClasses.data_missing)],
  ['data_wrong', (s) => String(s.failureClasses.data_wrong)],
  ['data_right_but_ignored', (s) => String(s.failureClasses.data_right_but_ignored)],
  ['citation precision', (s) => pct(s.citationPrecision)],
  ['tokens in/out', (s) => `${s.inputTokens}/${s.outputTokens}${s.tokensMeasured ? '' : ' (estimated)'}`],
  ['cost USD', (s) => (s.costUsd === null ? 'n/a (no pricing)' : s.costUsd.toFixed(6))],
  ['latency p50/p95 ms', (s) => `${s.latencyP50Ms.toFixed(1)}/${s.latencyP95Ms.toFixed(1)}`],
];
const width = Math.max(...rows.map(([label]) => label.length));
console.log(`  ${''.padEnd(width)}  ${results.map((r) => r.arm.name.padEnd(28)).join('')}`);
for (const [label, cell] of rows) console.log(`  ${label.padEnd(width)}  ${results.map((r) => cell(r.summary).padEnd(28)).join('')}`);

console.log('\nFailing cases');
for (const { traces } of results) {
  for (const t of traces.filter((item) => !item.pass)) {
    console.log(`  [${t.arm}] ${t.caseId}${t.critical ? ' (critical)' : ''}: ${t.failureClass}\n      ${t.problems.join('\n      ')}\n      fix: ${t.fix}`);
  }
}

const verdicts = results.slice(1).map((r) => verdict(results[0].traces, r.traces));
console.log('\nSwap verdict (per case, against the pinned arm)');
for (const v of verdicts) {
  console.log(`  ${v.candidate}: ${v.decision.toUpperCase()}, ${v.reason}`);
  if (v.regressions.length) console.log(`      regressions: ${v.regressions.join(', ')}`);
  if (v.improvements.length) console.log(`      improvements: ${v.improvements.join(', ')}`);
}

const tracePath = arg('--trace');
if (tracePath) fs.writeFileSync(tracePath, results.flatMap((r) => r.traces).map((t) => JSON.stringify(t)).join('\n') + '\n');
const jsonPath = arg('--json');
if (jsonPath) {
  fs.writeFileSync(jsonPath, `${JSON.stringify({ profile: profileName, retrieval, arms: results.map((r) => r.summary), verdicts }, null, 2)}\n`);
}
