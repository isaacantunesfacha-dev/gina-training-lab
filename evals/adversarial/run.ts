/**
 * Runs the adversarial probes and prints what broke, ranked by severity.
 * Offline: no model, no org, no network. Exit code is 0 by design; the ratchet in
 * scripts/adversarial-eval.test.mjs decides pass or fail.
 *
 * Usage: npm run eval:adversarial [-- --json <file>] [-- --write-baseline]
 */
import fs from 'node:fs';
import { collectMeasurements, runProbes } from './harness';

const results = await runProbes();
const measurements = collectMeasurements();
const broken = results.filter((r) => !r.holds).sort((a, b) => a.severity.localeCompare(b.severity) || a.id.localeCompare(b.id));

console.log(`\nProbes: ${results.length} | held: ${results.length - broken.length} | broke: ${broken.length}`);
for (const severity of ['S1', 'S2', 'S3', 'S4']) {
  console.log(`  ${severity}: ${broken.filter((r) => r.severity === severity).length} broke of ${results.filter((r) => r.severity === severity).length}`);
}
console.log('\nBroken claims');
for (const r of broken) {
  console.log(`  [${r.severity}] ${r.id} (${r.evidence})\n      ${r.observed}\n      ${r.ref}`);
}
console.log('\nMeasurements');
for (const m of measurements) console.log(`  ${m.label}: ${Number(m.value.toFixed(3))} (${m.detail})`);

const jsonFlag = process.argv.indexOf('--json');
if (jsonFlag > -1) {
  fs.writeFileSync(process.argv[jsonFlag + 1], `${JSON.stringify({ results, measurements }, null, 2)}\n`);
}

if (process.argv.includes('--write-baseline')) {
  const baseline = {
    note: 'Ratchet. A probe listed here is a known open weakness. Remove it when fixed; never add one to silence a regression without a report entry.',
    probeCount: results.length,
    openWeaknesses: Object.fromEntries(broken.map((r) => [r.id, r.severity])),
    measurementFloors: Object.fromEntries(measurements.map((m) => [m.id, Number(m.value.toFixed(3))])),
  };
  fs.writeFileSync(new URL('./baseline.json', import.meta.url), `${JSON.stringify(baseline, null, 2)}\n`);
  console.log('\nbaseline.json updated');
}
