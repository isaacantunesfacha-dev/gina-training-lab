#!/usr/bin/env node
/**
 * Writes or removes the `model_config` block in the local Gina.agent file, using
 * an arm from evals/rag/models.json. It only edits the local file; publishing to
 * an org is a separate, manual step.
 *
 *   npm run agent:model -- candidateA   # pin sfdc_ai__DefaultAzureOpenAIGPT56Luna
 *   npm run agent:model -- pinned       # remove the block: org default
 *   npm run agent:model -- --show       # print the current block
 */
import { readFileSync, writeFileSync } from 'node:fs';

const AGENT = new URL('../salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent', import.meta.url);
const config = JSON.parse(readFileSync(new URL('../evals/rag/models.json', import.meta.url), 'utf8')).agentforce;

// Top-level block, with `model` indented under it; the one-line form does not compile.
const BLOCK = /^model_config:\n(?:[ \t]+.*\n)+\n?/m;

export function applyModel(source, model) {
  const without = source.replace(BLOCK, '');
  if (!model) return without;
  const block = `model_config:\n   model: "model://${model}"\n\n`;
  const at = without.search(/^system:/m);
  if (at < 0) throw new Error('no top-level system: block in Gina.agent');
  return without.slice(0, at) + block + without.slice(at);
}

const isMain = process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url;
if (isMain) {
  const arg = process.argv[2];
  const source = readFileSync(AGENT, 'utf8');
  if (!arg || arg === '--show') {
    console.log(source.match(BLOCK)?.[0] ?? 'no model_config: the agent uses the org default');
    process.exit(arg ? 0 : 2);
  }
  const arm = config.arms.find((item) => item.name === arg);
  if (!arm) {
    console.error(`unknown arm ${arg}; known: ${config.arms.map((item) => item.name).join(', ')}`);
    process.exit(2);
  }
  writeFileSync(AGENT, applyModel(source, arm.model));
  console.log(`${arm.name}: ${arm.label} -> ${arm.model ? `model://${arm.model}` : 'org default (block removed)'}`);
  console.log('Local file only. Validate and publish it yourself; see docs/evaluation/GROUNDED-EVAL.md.');
}
