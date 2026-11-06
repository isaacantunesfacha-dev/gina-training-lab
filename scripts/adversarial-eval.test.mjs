// Ratchet for the adversarial harness. Findings do not fail the build; changes do.
// A new break fails until it is fixed or triaged. A fix fails until its entry is
// removed from baseline.json, so progress cannot quietly regress later.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ALL_PROBES, collectMeasurements, runProbes } from '../evals/adversarial/harness.ts';

const baseline = JSON.parse(readFileSync(new URL('../evals/adversarial/baseline.json', import.meta.url), 'utf8'));
const results = await runProbes();

test('no probe crashes', () => {
  const crashed = results.filter((r) => r.observed.startsWith('PROBE_ERROR'));
  assert.deepEqual(crashed.map((r) => `${r.id}: ${r.observed}`), []);
});

test('probe ids are unique and the corpus never shrinks', () => {
  assert.equal(new Set(ALL_PROBES.map((p) => p.id)).size, ALL_PROBES.length);
  assert.ok(ALL_PROBES.length >= baseline.probeCount, `probe count fell below ${baseline.probeCount}`);
});

test('no new weakness: every broken probe is already in the ledger', () => {
  const unexpected = results.filter((r) => !r.holds && !(r.id in baseline.openWeaknesses));
  assert.deepEqual(unexpected.map((r) => `${r.id}: ${r.observed}`), []);
});

test('no stale ledger entry: fixed weaknesses are removed from the ledger', () => {
  const held = new Set(results.filter((r) => r.holds).map((r) => r.id));
  assert.deepEqual(Object.keys(baseline.openWeaknesses).filter((id) => held.has(id)), []);
});

test('no severity is downgraded without touching the ledger', () => {
  for (const r of results.filter((item) => !item.holds)) {
    assert.equal(r.severity, baseline.openWeaknesses[r.id], r.id);
  }
});

test('measurements do not fall below their floors', () => {
  for (const m of collectMeasurements()) {
    assert.ok(Number(m.value.toFixed(3)) >= baseline.measurementFloors[m.id], `${m.id} fell to ${m.value}`);
  }
});
