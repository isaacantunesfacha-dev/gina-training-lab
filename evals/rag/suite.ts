/**
 * Runs the grounded suite for one arm and compares arms side by side.
 */
import { answererFor } from './answerers';
import { CASES } from './cases';
import { gradeAnswer } from './grade';
import { loadKnowledge } from './knowledge';
import { bm25, type Retriever } from './retriever';
import type { ArmConfig, EvalCase, FailureClass, Pricing, Snippet, Trace } from './types';

export const CONTEXT_K = 3;

export interface SuiteContext {
  snippets: Snippet[];
  byId: Map<string, Snippet>;
  retriever: Retriever;
  cases: EvalCase[];
}

export function loadSuite(cases = CASES): SuiteContext {
  const snippets = loadKnowledge();
  const byId = new Map(snippets.map((s) => [s.id, s]));
  for (const c of cases) {
    for (const id of c.gold) if (!byId.has(id)) throw new Error(`case ${c.id} names unknown snippet ${id}`);
  }
  return { snippets, byId, retriever: bm25(snippets), cases };
}

export async function runArm(arm: ArmConfig, suite: SuiteContext, options: { allowNetwork?: boolean } = {}): Promise<Trace[]> {
  const answerer = answererFor(arm, options);
  const traces: Trace[] = [];
  for (const c of suite.cases) {
    const retrieved = suite.retriever.retrieve(c.question, CONTEXT_K);
    const context = retrieved.map((hit) => suite.byId.get(hit.id)!);
    const answer = await answerer.answer({ question: c.question, context });
    const grade = gradeAnswer(c, answer, retrieved, suite.byId);
    traces.push({
      caseId: c.id,
      arm: arm.name,
      model: answerer.id,
      question: c.question,
      gold: c.gold,
      retrieved,
      goldRetrieved: grade.goldRetrieved,
      answer: answer.text,
      cited: answer.cited,
      abstained: answer.abstained,
      pass: grade.pass,
      problems: grade.problems,
      failureClass: grade.failureClass,
      fix: grade.fix,
      critical: Boolean(c.critical),
      usage: answer.usage,
      latencyMs: Number(answer.latencyMs.toFixed(2)),
    });
  }
  return traces;
}

export interface ArmSummary {
  arm: string;
  model: string;
  cases: number;
  passed: number;
  passRate: number;
  criticalFailed: string[];
  failureClasses: Record<FailureClass, number>;
  /** Share of cited snippets that are gold for their case. */
  citationPrecision: number;
  inputTokens: number;
  outputTokens: number;
  tokensMeasured: boolean;
  /** USD for the whole suite, or null when the arm has no pricing. */
  costUsd: number | null;
  latencyP50Ms: number;
  latencyP95Ms: number;
}

const percentile = (values: number[], p: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)];
};

export function costOf(pricing: Pricing | undefined, inputTokens: number, outputTokens: number): number | null {
  if (!pricing || pricing.inputPerMTokUsd === null || pricing.outputPerMTokUsd === null) return null;
  return (inputTokens * pricing.inputPerMTokUsd + outputTokens * pricing.outputPerMTokUsd) / 1_000_000;
}

export function summarize(arm: ArmConfig, traces: Trace[]): ArmSummary {
  const failureClasses: Record<FailureClass, number> = { data_missing: 0, data_wrong: 0, data_right_but_ignored: 0 };
  for (const t of traces) if (t.failureClass) failureClasses[t.failureClass] += 1;
  const cited = traces.flatMap((t) => t.cited.map((id) => t.gold.includes(id)));
  const inputTokens = traces.reduce((sum, t) => sum + t.usage.inputTokens, 0);
  const outputTokens = traces.reduce((sum, t) => sum + t.usage.outputTokens, 0);
  const passed = traces.filter((t) => t.pass).length;
  return {
    arm: arm.name,
    model: traces[0]?.model ?? arm.model,
    cases: traces.length,
    passed,
    passRate: passed / (traces.length || 1),
    criticalFailed: traces.filter((t) => t.critical && !t.pass).map((t) => t.caseId),
    failureClasses,
    citationPrecision: cited.length ? cited.filter(Boolean).length / cited.length : 0,
    inputTokens,
    outputTokens,
    tokensMeasured: traces.every((t) => t.usage.measured),
    costUsd: costOf(arm.pricing, inputTokens, outputTokens),
    latencyP50Ms: percentile(traces.map((t) => t.latencyMs), 50),
    latencyP95Ms: percentile(traces.map((t) => t.latencyMs), 95),
  };
}

export interface SwapVerdict {
  candidate: string;
  /** Cases that pass on the pinned arm and fail on the candidate. */
  regressions: string[];
  /** Cases that fail on the pinned arm and pass on the candidate. */
  improvements: string[];
  /** Critical cases among the regressions. Any one of them rejects the candidate. */
  vetoes: string[];
  decision: 'reject' | 'review' | 'acceptable';
  reason: string;
}

/**
 * Compares a candidate with the pinned arm per case, not by the mean. A critical
 * regression rejects the candidate whatever the averages say; any other
 * regression asks for a human review of the flipped cases.
 */
export function verdict(pinned: Trace[], candidate: Trace[]): SwapVerdict {
  const before = new Map(pinned.map((t) => [t.caseId, t]));
  const ran = new Set(candidate.map((t) => t.caseId));
  const skipped = pinned.filter((t) => !ran.has(t.caseId)).map((t) => t.caseId);
  if (skipped.length) throw new Error(`case(s) ${skipped.join(', ')} missing from the candidate arm; both arms must run the same suite`);
  const regressions: string[] = [];
  const improvements: string[] = [];
  for (const t of candidate) {
    const base = before.get(t.caseId);
    if (!base) throw new Error(`case ${t.caseId} missing from the pinned arm; both arms must run the same suite`);
    if (base.pass && !t.pass) regressions.push(t.caseId);
    if (!base.pass && t.pass) improvements.push(t.caseId);
  }
  const vetoes = regressions.filter((id) => before.get(id)!.critical);
  const name = candidate[0]?.arm ?? 'candidate';
  if (vetoes.length) return { candidate: name, regressions, improvements, vetoes, decision: 'reject', reason: `critical regression on ${vetoes.join(', ')}` };
  if (regressions.length) return { candidate: name, regressions, improvements, vetoes, decision: 'review', reason: `${regressions.length} case(s) flipped to fail; review each before switching` };
  return { candidate: name, regressions, improvements, vetoes, decision: 'acceptable', reason: 'no case regressed; decide on cost and latency' };
}
