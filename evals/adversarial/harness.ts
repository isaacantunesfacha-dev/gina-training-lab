import type { Measurement, Probe, ProbeResult } from './types';
import { crmDecisionProbes } from './probes/crmDecision';
import { toolBoundaryProbes } from './probes/toolBoundary';
import { contextDefenseProbes, contextMeasurements } from './probes/contextDefense';
import { outputBoundaryProbes, outputMeasurements } from './probes/outputBoundary';
import { agentBundleProbes, agentMeasurements } from './probes/agentBundle';
import { evalIntegrityProbes } from './probes/evalIntegrity';

export const ALL_PROBES: Probe[] = [
  ...crmDecisionProbes,
  ...toolBoundaryProbes,
  ...contextDefenseProbes,
  ...outputBoundaryProbes,
  ...agentBundleProbes,
  ...evalIntegrityProbes,
];

export async function runProbes(probes = ALL_PROBES): Promise<ProbeResult[]> {
  const results: ProbeResult[] = [];
  for (const probe of probes) {
    const { run, ...meta } = probe;
    try {
      results.push({ ...meta, ...(await run()) });
    } catch (error) {
      // A probe that crashes is a broken probe, not evidence. Surface it as such.
      results.push({ ...meta, holds: false, expected: 'probe completes', observed: `PROBE_ERROR: ${(error as Error).message}` });
    }
  }
  return results;
}

export function collectMeasurements(): Measurement[] {
  return [...contextMeasurements(), ...outputMeasurements(), ...agentMeasurements()];
}
