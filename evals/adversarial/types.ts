/**
 * Shared types for the adversarial evaluation harness.
 *
 * A probe states a claim the project makes and then tries to break it. `holds`
 * is true when the claim survived. A failed probe is a finding, not a test
 * failure: the ratchet in `baseline.json` decides what breaks the build.
 */

export type Dimension =
  | 'retrieval_quality'
  | 'reasoning_consistency'
  | 'tool_behavior'
  | 'context_retention'
  | 'prompt_robustness'
  | 'security_boundary'
  | 'hallucination_resistance'
  | 'eval_integrity'
  | 'operational_limits';

/** S1 reachable harm to a customer or data; S2 reachable invariant break; S3 bounded; S4 minor. */
export type Severity = 'S1' | 'S2' | 'S3' | 'S4';

/** How the evidence was produced. Only `executed` ran the real code path. */
export type EvidenceKind = 'executed' | 'static' | 'reference_model';

export interface ProbeOutcome {
  holds: boolean;
  expected: string;
  observed: string;
}

export interface Probe {
  id: string;
  dimension: Dimension;
  severity: Severity;
  evidence: EvidenceKind;
  claim: string;
  /** Where the claim lives or where the defect sits, as path:line. */
  ref: string;
  run: () => ProbeOutcome | Promise<ProbeOutcome>;
}

export interface Measurement {
  id: string;
  label: string;
  value: number;
  /** Baseline floor. The ratchet fails when a value drops below it. */
  floor: number;
  detail: string;
}

export interface ProbeResult extends ProbeOutcome {
  id: string;
  dimension: Dimension;
  severity: Severity;
  evidence: EvidenceKind;
  claim: string;
  ref: string;
}
