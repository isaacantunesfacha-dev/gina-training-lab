#!/usr/bin/env node
/**
 * Summarize an Agentforce Studio (NGT) agent-test run from its JSON output.
 *
 * The Salesforce CLI's human formatter does not always translate NGT scorer
 * payloads into pass/fail counts (scorer `result` can be null while the
 * authoritative verdict lives inside `scorerResponse`). This script reads the
 * JSON produced by:
 *
 *   sf agent test results -o gina-dev -i <JOB_ID> \
 *     --test-runner agentforce-studio --result-format json > results.json
 *
 * and prints one row per test case/scorer plus a final summary, exiting
 * 1 for a failed check or 2 for incomplete evidence. It is intentionally dependency-free.
 */
import { readFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) {
  console.error('usage: node scripts/agent-test-report.mjs <results.json>');
  process.exit(2);
}

let rawData;
try {
  rawData = JSON.parse(readFileSync(file === '-' ? 0 : file, 'utf8'));
} catch {
  console.error('INCOMPLETE: unreadable results file');
  process.exit(2);
}
// `sf agent test run --json` wraps the result; `sf agent test results --json`
// returns it at the top level. Accept both.
const data = rawData?.result ?? rawData ?? {};
const cases = Array.isArray(data.testCases) ? data.testCases : [];
if (cases.length === 0) {
  console.error('INCOMPLETE: no test cases');
  process.exit(2);
}

const normalizeList = (value) => {
  if (value === undefined || value === null) return [];
  const text = String(value).trim();
  if (!text || text === '[]') return [];
  const inner = text.replace(/^\[/, '').replace(/\]$/, '');
  return inner
    .split(',')
    .map((item) => item.trim().replace(/^['"]|['"]$/g, ''))
    .filter(Boolean)
    .sort();
};

function evaluate(raw) {
  let value = raw;
  if (typeof raw === 'string') {
    try { value = JSON.parse(raw); } catch { return 'INCOMPLETE'; }
  }
  if (value?.agentResponse?.type === 'FailureMessage' || value?.value?.messageType === 'Failure') return 'FAIL';
  const status = String(value?.status ?? '').toUpperCase();
  if (status === 'FAIL') return 'FAIL';
  if (status && status !== 'PASS') return 'INCOMPLETE';
  if (value?.expectedValue == null && value?.actualValue == null) {
    return status === 'PASS' ? 'PASS' : 'INCOMPLETE';
  }
  if (value.expectedValue == null || value.actualValue == null) return 'INCOMPLETE';
  const expected = normalizeList(value.expectedValue);
  const actual = normalizeList(value.actualValue);
  return JSON.stringify(expected) === JSON.stringify(actual) ? 'PASS' : 'FAIL';
}

let failed = 0;
let incomplete = 0;
const summary = data.summary ?? {};
if (summary.totalNumberOfTestCases != null && Number(summary.totalNumberOfTestCases) !== cases.length) {
  console.error('INCOMPLETE: case count differs from summary');
  incomplete++;
}

console.log('Agentforce test results');
for (const [index, testCase] of cases.entries()) {
  const scorers = testCase?.testScorerResults;
  if (!Array.isArray(scorers) || !scorers.length) {
    console.log(`#${index + 1} INCOMPLETE: no scorers`);
    incomplete++;
    continue;
  }
  for (const scorer of scorers) {
    const named = typeof scorer?.scorerName === 'string' && scorer.scorerName.trim();
    const verdict = named ? evaluate(scorer.scorerResponse) : 'INCOMPLETE';
    if (verdict === 'FAIL') failed++;
    if (verdict === 'INCOMPLETE') incomplete++;
    console.log(`#${index + 1} ${verdict} ${named || 'Missing scorer name'}`);
  }
}

const percent = (key) => (summary[key] === undefined ? 'n/a' : `${summary[key]}%`);
console.log('\nSummary');
console.log('-------');
console.log(`topic match:      ${percent('topicPassPercent')}`);
console.log(`action match:     ${percent('actionPassPercent')}`);
console.log(`outcome eval:     ${percent('outcomeEvalPassPercent')}`);
console.log(`test cases:       ${cases.length}`);
console.log(`failing scorers:  ${failed}`);

console.log(`incomplete checks: ${incomplete}`);
console.log(`Result: ${failed ? 'FAIL' : incomplete ? 'INCOMPLETE' : 'PASS'}`);
process.exitCode = failed ? 1 : incomplete ? 2 : 0;
