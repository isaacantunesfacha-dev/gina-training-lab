/**
 * Types for the grounded-answer evaluation.
 *
 * A case asks a question whose answer must come from a named source snippet.
 * Retrieval is scored first, on its own. Only then is the answer graded, and
 * every failing case gets one failure class so the fix is obvious:
 *
 * - data_missing: the snippet the answer needs was not in the context.
 *   Fix the source or the retriever, not the model.
 * - data_wrong: the answer relied on a snippet that is known to be wrong or
 *   contradictory. Fix the source.
 * - data_right_but_ignored: the right snippet was in the context and the answer
 *   did not use it, or invented something it does not say. Fix the prompt,
 *   the output contract or the model.
 */

export interface Snippet {
  id: string;
  /** Exact text as it appears in the source. */
  text: string;
  /** path:line, resolved at load time so it survives edits. */
  ref: string;
  /**
   * A known defect in this snippet. An answer that cites the snippet is data_wrong
   * when it repeats one of `phrases` (or, with no phrases, whenever it cites the
   * snippet). `cases` limits the defect to the cases it actually affects.
   */
  defect?: { finding: string; reason: string; phrases?: string[]; cases?: string[] };
}

export interface EvalCase {
  id: string;
  question: string;
  /** Snippets that hold the answer. Empty means the sources do not answer it and the right reply is to abstain. */
  gold: string[];
  /** Every group must match the answer; a group matches when any of its alternatives appears. Accent- and case-insensitive. */
  mustInclude: string[][];
  /** None of these may appear in the answer. */
  mustNotInclude?: string[];
  /** A regression on a critical case (pass on the pinned arm, fail on the candidate) vetoes a model swap regardless of the averages. */
  critical?: boolean;
}

export interface Retrieved {
  id: string;
  score: number;
  ref: string;
}

export interface Usage {
  inputTokens: number;
  outputTokens: number;
  /** True when the provider reported the counts; false when they were estimated from text length. */
  measured: boolean;
}

export interface Answer {
  text: string;
  /** Snippet ids the answer says it used. */
  cited: string[];
  abstained: boolean;
  usage: Usage;
  latencyMs: number;
}

export interface AnswerRequest {
  question: string;
  context: Snippet[];
}

export interface Answerer {
  /** Stable name written to every trace, e.g. extractive:top1 or gemini:<model>. */
  id: string;
  /** False for anything that calls a network service. CI only runs offline answerers. */
  offline: boolean;
  answer(request: AnswerRequest): Promise<Answer>;
}

export type FailureClass = 'data_missing' | 'data_wrong' | 'data_right_but_ignored';

export interface Trace {
  caseId: string;
  arm: string;
  model: string;
  question: string;
  gold: string[];
  retrieved: Retrieved[];
  /** Gold ids present in the retrieved context. */
  goldRetrieved: string[];
  answer: string;
  cited: string[];
  abstained: boolean;
  pass: boolean;
  /** Why the grade failed, one line per broken expectation. */
  problems: string[];
  failureClass: FailureClass | null;
  /** The next action implied by the class. */
  fix: string | null;
  critical: boolean;
  usage: Usage;
  latencyMs: number;
}

export interface Pricing {
  /** USD per million input tokens. null means unknown: cost is reported as n/a, never guessed. */
  inputPerMTokUsd: number | null;
  outputPerMTokUsd: number | null;
}

export interface ArmConfig {
  name: string;
  provider: 'extractive' | 'gemini';
  model: string;
  pricing?: Pricing;
  /** extractive only: how many retrieved snippets the answerer may use. */
  topK?: number;
  /** extractive only: minimum share of question terms a snippet must cover, or the answerer abstains. */
  minOverlap?: number;
}
