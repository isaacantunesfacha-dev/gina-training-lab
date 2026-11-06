import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const read = (relative: string): string => fs.readFileSync(path.join(ROOT, relative), 'utf8');

export const AGENT_PATH = 'salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent';
export const APEX = 'salesforce/force-app/main/default/classes';
export const SPEC_PATH = 'salesforce/specs/GinaPresalesSDR-ngtTestSpec.yaml';
export const TESTDEF_PATH = 'salesforce/force-app/main/default/aiTestingDefinitions/GinaPresalesSDR.aiTestingDefinition-meta.xml';

/** 1-based line of the first match, for path:line references that survive edits. */
export function lineOf(relative: string, needle: string): string {
  const index = read(relative).split('\n').findIndex((line) => line.includes(needle));
  return `${relative}:${index + 1}`;
}
