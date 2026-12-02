// The packaged Gina agent serves the store owner only. The pre-sales conversation
// is a separate portfolio demo that must stay outside every package directory.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');

const GINA = 'salesforce/agent/main/default/aiAuthoringBundles/Gina/Gina.agent';
const DEMO_DIR = 'demos/salesforce-presales';
const DEMO = `${DEMO_DIR}/agent/main/default/aiAuthoringBundles/Presales_Demo/Presales_Demo.agent`;

const subagents = (source) => [...source.matchAll(/^subagent (\w+):/gm)].map((m) => m[1]);

test('Gina agent has only the store-owner subagents', () => {
  assert.deepEqual(subagents(read(GINA)).sort(), ['customer_care', 'off_topic']);
});

test('Gina agent carries no pre-sales or vendor sales content', () => {
  const source = read(GINA).toLowerCase();
  for (const term of ['pré-venda', 'pre-venda', 'sdr', 'discovery', 'prospect', 'sales cloud', 'agentforce foundations', 'lista pública', 'como a salesforce pode ajudar']) {
    assert.ok(!source.includes(term), `Gina.agent should not mention "${term}"`);
  }
});

test('Gina agent asks for a sober tone on consent, privacy and refusals', () => {
  const source = read(GINA);
  assert.match(source, /Em consentimento, privacidade, dados pessoais e recusas, fale de forma sóbria/);
});

test('pre-sales demo is outside every package directory of the Salesforce project', () => {
  const project = JSON.parse(read('salesforce/sfdx-project.json'));
  for (const dir of project.packageDirectories) {
    const absolute = path.resolve(ROOT, 'salesforce', dir.path);
    assert.ok(!path.resolve(ROOT, DEMO).startsWith(absolute + path.sep), `demo must not live under ${dir.path}`);
  }
  const demoProject = JSON.parse(read(`${DEMO_DIR}/sfdx-project.json`));
  assert.ok(demoProject.packageDirectories.every((dir) => !dir.package), 'demo project must not define a package');
  assert.equal(demoProject.namespace, undefined);
});

test('pre-sales demo is labelled as a portfolio demo that does not represent Salesforce', () => {
  const demo = read(DEMO);
  assert.match(demo, /agent_label: "Demo de pré-venda \(portfólio\)"/);
  assert.match(demo, /welcome: "[^"]*não representa a Salesforce/);
  assert.match(read(`${DEMO_DIR}/README.md`), /not affiliated with or endorsed by Salesforce/);
});

test('no Agentforce test definition ships inside the package directory', () => {
  assert.ok(!fs.existsSync(path.join(ROOT, 'salesforce/force-app/main/default/aiTestingDefinitions')));
});
