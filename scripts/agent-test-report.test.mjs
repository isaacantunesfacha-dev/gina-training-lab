import assert from 'node:assert/strict';
import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./agent-test-report.mjs', import.meta.url));
const scored = scorerResponse => ({ testScorerResults: [{ scorerName: 'routing', scorerResponse }] });
const passed = scored({ status: 'Pass' });
for (const [name, cases, expected, count = cases.length] of [
  ['explicit pass', [passed], 0],
  ['empty action lists', [scored({ expectedValue: [], actualValue: [] })], 0],
  ['wrong action', [scored({ expectedValue: [], actualValue: ['send'] })], 1],
  ['failure takes precedence', [{}, scored({ status: 'Fail' })], 1],
  ['empty suite', [], 2],
  ['missing scorers', [passed, { testScorerResults: [] }], 2],
  ['missing expectation', [scored({ actualValue: [] })], 2],
  ['malformed scorer', [scored('invalid')], 2],
  ['inconsistent summary', [passed], 2, 5],
]) {
  test(`Agentforce report: ${name}`, () => {
    const input = JSON.stringify({ result: { testCases: cases, summary: { totalNumberOfTestCases: count } } });
    const run = spawnSync(process.execPath, [script, '-'], { input, encoding: 'utf8' });
    assert.equal(run.status, expected, run.stderr);
    assert.ok((run.stdout + run.stderr).includes(['PASS', 'FAIL', 'INCOMPLETE'][expected]));
  });
}
