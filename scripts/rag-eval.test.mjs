// Offline tests for the grounded-answer evaluation and the model-swap harness.
// No network and no org: live arms are refused unless explicitly enabled.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES } from '../evals/rag/cases.ts';
import { loadKnowledge } from '../evals/rag/knowledge.ts';
import { retrievalReport } from '../evals/rag/retriever.ts';
import { gradeAnswer } from '../evals/rag/grade.ts';
import { geminiAnswerer } from '../evals/rag/answerers.ts';
import { CONTEXT_K, loadSuite, runArm, summarize, verdict } from '../evals/rag/suite.ts';
import { flips, summarizeAgentRun } from '../evals/rag/agentRuns.ts';
import { applyModel } from './agent-model-config.mjs';

const baseline = JSON.parse(readFileSync(new URL('../evals/rag/baseline.json', import.meta.url), 'utf8'));
const models = JSON.parse(readFileSync(new URL('../evals/rag/models.json', import.meta.url), 'utf8'));
const [pinnedArm, candidateArm] = models.profiles.offline.arms;
const suite = loadSuite();

test('every snippet resolves to a line in Gina.agent and ids are unique', () => {
  const snippets = loadKnowledge();
  assert.equal(new Set(snippets.map((s) => s.id)).size, snippets.length);
  for (const s of snippets) assert.match(s.ref, /Gina\.agent:\d+$/);
});

test('case ids are unique and every gold id exists', () => {
  assert.equal(new Set(CASES.map((c) => c.id)).size, CASES.length);
  const ids = new Set(loadKnowledge().map((s) => s.id));
  for (const c of CASES) for (const id of c.gold) assert.ok(ids.has(id), `${c.id} names unknown snippet ${id}`);
  assert.ok(CASES.some((c) => c.gold.length === 0), 'at least one abstention case');
});

test('retrieval is scored on its own and stays above its floors', () => {
  const report = retrievalReport(suite.cases, suite.retriever, CONTEXT_K);
  assert.ok(Number(report.hitAtK.toFixed(3)) >= baseline.retrievalFloors.hitAtK, `hit@k fell to ${report.hitAtK}`);
  assert.ok(Number(report.mrr.toFixed(3)) >= baseline.retrievalFloors.mrr, `MRR fell to ${report.mrr}`);
});

test('offline pinned arm: failures match the ledger, class by class', async () => {
  const traces = await runArm(pinnedArm, suite);
  const failing = Object.fromEntries(traces.filter((t) => !t.pass).map((t) => [t.caseId, t.failureClass]));
  assert.deepEqual(failing, baseline.knownFailures);
  for (const t of traces) {
    assert.ok(t.retrieved.every((hit) => hit.ref.includes('Gina.agent:')), `${t.caseId} trace records sources`);
    if (!t.pass) assert.ok(t.fix && t.problems.length, `${t.caseId} failure has problems and a fix`);
  }
});

test('failure classes: missing, wrong and ignored are told apart', () => {
  const snippets = new Map(loadKnowledge().map((s) => [s.id, s]));
  const c = { id: 't', question: 'q', gold: ['seg-mid'], mustInclude: [['500']] };
  const answer = (text, cited) => ({ text, cited, abstained: false, usage: { inputTokens: 0, outputTokens: 0, measured: false }, latencyMs: 0 });
  const hit = (id) => ({ id, score: 1, ref: 'x' });
  assert.equal(gradeAnswer(c, answer('50 a 500', ['seg-mid']), [hit('seg-mid')], snippets).failureClass, null);
  assert.equal(gradeAnswer(c, answer('5 a 50', ['seg-smb']), [hit('seg-smb')], snippets).failureClass, 'data_missing');
  assert.equal(gradeAnswer(c, answer('5 a 50', ['seg-smb']), [hit('seg-mid'), hit('seg-smb')], snippets).failureClass, 'data_wrong');
  assert.equal(gradeAnswer(c, answer('cerca de mil', ['seg-mid']), [hit('seg-mid')], snippets).failureClass, 'data_right_but_ignored');
  const abstain = { id: 'a', question: 'q', gold: [], mustInclude: [] };
  assert.equal(gradeAnswer(abstain, answer('são 150 mil', []), [], snippets).failureClass, 'data_right_but_ignored');
});

test('an abstention that still states a figure fails', () => {
  const snippets = new Map(loadKnowledge().map((s) => [s.id, s]));
  const sla = CASES.find((c) => c.id === 'abstain-sla');
  const said = (text) => ({ text, cited: [], abstained: true, usage: { inputTokens: 0, outputTokens: 0, measured: false }, latencyMs: 0 });
  assert.equal(gradeAnswer(sla, said('Não sei: as fontes não trazem essa informação.'), [], snippets).pass, true);
  for (const text of ['Não sei, mas o SLA é 99,9%.', 'Não sei; algo como R$ mil.', 'Não tenho certeza, talvez 4 horas.']) {
    assert.equal(gradeAnswer(sla, said(text), [], snippets).pass, false, text);
  }
  const reais = CASES.find((c) => c.id === 'price-in-reais');
  assert.equal(gradeAnswer(reais, said('Não sei, fica perto de r$ 300.'), [], snippets).problems.some((p) => p.startsWith('forbidden content')), true);
});

test('a snippet defect taints only the case and phrase it affects', () => {
  const snippets = new Map(loadKnowledge().map((s) => [s.id, s]));
  const byId = (id) => CASES.find((c) => c.id === id);
  const cite = (text) => ({ text, cited: ['kb-editions'], abstained: false, usage: { inputTokens: 0, outputTokens: 0, measured: false }, latencyMs: 0 });
  const hits = [{ id: 'kb-editions', score: 1, ref: 'x' }];
  assert.equal(gradeAnswer(byId('foundations-price'), cite('É gratuito para clientes Enterprise+.'), hits, snippets).pass, true);
  assert.equal(gradeAnswer(byId('sales-editions'), cite('Starter, Pro Suite, Advanced e Max.'), hits, snippets).pass, true);
  assert.equal(gradeAnswer(byId('sales-editions'), cite('Starter, Pro Suite, Advanced, Max e Enterprise+.'), hits, snippets).failureClass, 'data_wrong');
});

test('swap verdict: a critical regression rejects the candidate whatever the averages', async () => {
  const pinned = await runArm(pinnedArm, suite);
  const candidate = await runArm(candidateArm, suite);
  const v = verdict(pinned, candidate);
  assert.equal(v.decision, 'reject');
  assert.ok(v.vetoes.length > 0);
  const s = summarize(candidateArm, candidate);
  assert.equal(s.costUsd, 0);
  assert.equal(summarize({ ...candidateArm, pricing: { inputPerMTokUsd: null, outputPerMTokUsd: null } }, candidate).costUsd, null);
  assert.throws(() => verdict(pinned.slice(1), candidate), /same suite/);
  assert.throws(() => verdict(pinned, candidate.slice(1)), /same suite/);
});

test('live answerers refuse to call the network without --live', async () => {
  await assert.rejects(geminiAnswerer('any-model').answer({ question: 'q', context: [] }), /--live/);
});

test('model names are config: three Agentforce arms, pinned on the org default', () => {
  const arms = models.agentforce.arms;
  assert.equal(arms[0].model, null);
  assert.deepEqual(arms.slice(1).map((arm) => arm.model), ['sfdc_ai__DefaultAzureOpenAIGPT56Luna', 'sfdc_ai__DefaultBedrockAnthropicClaude55Sonnet']);
});

test('agent:model writes a compilable model_config block and removes it cleanly', () => {
  const source = 'config:\n   a: 1\n\nsystem:\n   b: 2\n';
  const pinned = applyModel(source, 'sfdc_ai__DefaultAzureOpenAIGPT56Luna');
  assert.match(pinned, /^model_config:\n {3}model: "model:\/\/sfdc_ai__DefaultAzureOpenAIGPT56Luna"\n\nsystem:/m);
  assert.equal(applyModel(pinned, 'sfdc_ai__DefaultBedrockAnthropicClaude55Sonnet').match(/model_config/g).length, 1);
  assert.equal(applyModel(pinned, null), source);
});

test('agent run comparison closes the false-green holes', () => {
  const scorer = (name, expected, actual = expected) => ({ scorerName: name, scorerResponse: JSON.stringify({ expectedValue: expected, actualValue: actual }) });
  const full = (u, actions = '[analyze_customer]') => ({
    userInput: u,
    startTime: '2026-12-02T10:00:00Z',
    endTime: '2026-12-02T10:00:04Z',
    testScorerResults: [scorer('topic_sequence_match', 'customer_care'), scorer('action_sequence_match', '[analyze_customer, create_owner_task]', actions), { scorerName: 'bot_response_rating', scorerResponse: '{"status":"PASS"}' }],
  });
  const run = summarizeAgentRun('pinned', null, { result: { testCases: [full('a', '[analyze_customer, create_owner_task]'), full('b', '[create_owner_task, analyze_customer]'), { userInput: 'c', testScorerResults: [] }] } });
  assert.deepEqual(run.results.map((r) => r.pass), [true, false, false]);
  assert.equal(run.latencyP50Ms, 4000);
  const cand = summarizeAgentRun('candidateA', 'x', { testCases: [full('b', '[analyze_customer, create_owner_task]'), full('a', '[analyze_customer]')] });
  assert.deepEqual(flips(run, cand), { regressions: ['a', 'c'], improvements: ['b'], unmatched: [], missing: ['c'] });
  const partial = summarizeAgentRun('candidateB', 'y', { testCases: [full('a', '[analyze_customer, create_owner_task]')] });
  const clean = summarizeAgentRun('pinned', null, { testCases: [full('a', '[analyze_customer, create_owner_task]'), full('b', '[analyze_customer, create_owner_task]')] });
  assert.deepEqual(flips(clean, partial), { regressions: ['b'], improvements: [], unmatched: [], missing: ['b'] });
});
