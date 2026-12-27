import {
  runDeterministicDomainTests,
  runContextEngineeringTests,
  loadLastRunResults,
  SUITE_VERSION,
} from '../src/utils/challengeRunner';

console.log(`Gina Training Lab ${SUITE_VERSION} | Offline evaluation`);
for (const [suite, results, expected] of [
  ['CRM', runDeterministicDomainTests(), 21],
  ['Context and security', runContextEngineeringTests(), 28],
] as const) {
  let passed = 0;
  for (const result of results) {
    const ok = result.status === 'aprovado' && result.independentChecks.every(check => check.passed);
    if (ok) passed++;
    console.log(`${ok ? 'PASS' : 'FAIL'} ${result.id}`);
  }
  console.log(`${suite} | ${passed}/${results.length} passed, ${expected} expected`);
  if (results.length !== expected || passed !== results.length) process.exitCode = 1;
}

const stored = loadLastRunResults().filter(result => result.category === 'gemini_solver');
console.log('Historical AI results only | No model calls made');
for (const [index, result] of stored.entries()) {
  const status = result.status === 'aprovado' ? 'approved'
    : result.status === 'revisao_humana_pendente' ? 'review pending'
    : result.status === 'bloqueado' ? 'blocked' : 'unknown';
  console.log(`Stored case ${index + 1} | ${status}`);
}
