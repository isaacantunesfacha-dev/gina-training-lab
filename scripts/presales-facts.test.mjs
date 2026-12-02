// The pre-sales demo may only state Salesforce facts that are listed, with a
// source URL and a verification date, in demos/salesforce-presales/knowledge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DEMO = 'demos/salesforce-presales';
const AGENT = `${DEMO}/agent/main/default/aiAuthoringBundles/Presales_Demo/Presales_Demo.agent`;
const FACTS = `${DEMO}/knowledge/salesforce-facts.yaml`;
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

/** Reads the flat facts file: "- id:" starts an entry, then key: "value" lines. */
function loadFacts() {
  const facts = [];
  for (const line of read(FACTS).split('\n')) {
    const id = line.match(/^\s*- id: ([a-z0-9-]+)\s*$/);
    if (id) {
      facts.push({ id: id[1] });
      continue;
    }
    const field = line.match(/^\s+(claim|source|verified_on): "(.*)"\s*$/);
    if (field && facts.length) facts.at(-1)[field[1]] = field[2];
  }
  return facts;
}

const promptFacts = () =>
  new Map([...read(AGENT).matchAll(/^\s+- \[([a-z0-9-]+)\] (.+)$/gm)].map((m) => [m[1], m[2].trim()]));

test('every fact has a claim, an official https source and a verification date', () => {
  const facts = loadFacts();
  assert.ok(facts.length > 0);
  const ids = new Set();
  for (const fact of facts) {
    assert.ok(!ids.has(fact.id), `duplicate id ${fact.id}`);
    ids.add(fact.id);
    assert.ok(fact.claim, `${fact.id}: missing claim`);
    assert.match(fact.source ?? '', /^https:\/\/www\.salesforce\.com\//, `${fact.id}: source must be an official salesforce.com URL`);
    assert.match(fact.verified_on ?? '', /^\d{4}-\d{2}-\d{2}$/, `${fact.id}: verified_on must be YYYY-MM-DD`);
  }
});

test('the prompt states exactly the facts in the knowledge file, verbatim', () => {
  const inFile = new Map(loadFacts().map((f) => [f.id, f.claim]));
  const inPrompt = promptFacts();
  assert.deepEqual([...inPrompt.keys()].sort(), [...inFile.keys()].sort());
  for (const [id, claim] of inFile) assert.equal(inPrompt.get(id), claim, `prompt drifted from ${FACTS} for ${id}`);
});

test('the prompt tells the agent to answer only from the facts or say it does not know', () => {
  const agent = read(AGENT);
  assert.match(agent, /responda só com estes fatos/);
  assert.match(agent, /diga que não sabe/);
});

test('pricing guidance is one consistent statement', () => {
  const agent = read(AGENT);
  assert.match(agent, /PREÇO \(regra única\)/);
  assert.match(agent, /Existe uma lista pública em dólar/);
  for (const contradiction of ['preço não é público', 'sob consulta']) {
    assert.ok(!agent.includes(contradiction), `remove "${contradiction}"`);
  }
});

test('claims without a source are gone from the prompt', () => {
  const agent = read(AGENT);
  const unsourced = [
    'Enterprise+',
    'Agentforce Foundations',
    '30 dias',
    'mais de 30 usuários',
    'sem resolução, sem cobrança',
    'Formulário de contato',
    'opt-in explícito no Brasil',
    'Data Cloud',
    'Work OS',
    'Atlas Reasoning Engine',
    'Einstein Trust Layer',
    'Zero Copy',
    'SMB (5–50 usuários)',
    'cases públicos',
  ];
  for (const claim of unsourced) assert.ok(!agent.includes(claim), `unsourced claim still in the prompt: "${claim}"`);
});
