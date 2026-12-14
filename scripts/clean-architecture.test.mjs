import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { listCrmCustomers } from '../src/application/useCases/listCrmCustomers.ts';
import { createOwnerTask } from '../src/application/useCases/createOwnerTask.ts';
import { DEMO_CONTACTS, DEMO_ORDERS, DEMO_TODAY } from '../src/integrations/salesforce/demoData.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const demoPorts = () => ({
  demoData: {
    getDemoSnapshot: () => ({
      contacts: DEMO_CONTACTS,
      orders: DEMO_ORDERS,
      referenceDate: DEMO_TODAY,
    }),
  },
  liveReader: {
    isConfigured: () => false,
    readLiveSnapshot: async () => {
      throw new Error('should not be called');
    },
  },
  taskWriter: {
    isValidContactId: (id) => typeof id === 'string' && /^003[A-Za-z0-9]{12,15}$/.test(id),
    ensureOwnerTask: async () => ({ id: '00T000000000001AAA', created: true, url: 'https://example.org/00T' }),
  },
});

test('listCrmCustomers runs in demo mode without Express or env vars', async () => {
  const result = await listCrmCustomers({ source: 'demo' }, demoPorts());
  assert.equal(result.ok, true);
  assert.equal(result.data.source, 'demo');
  assert.equal(result.data.referenceDate, DEMO_TODAY.toISOString().slice(0, 10));
  assert.ok(result.data.customers.length > 0);
});

test('listCrmCustomers returns 503 when live org port is not configured', async () => {
  const result = await listCrmCustomers({ source: 'org' }, demoPorts());
  assert.equal(result.ok, false);
  assert.equal(result.status, 503);
  assert.equal(result.code, 'salesforce_not_configured');
});

test('listCrmCustomers maps live snapshot through injected CrmReadPort', async () => {
  const ports = {
    ...demoPorts(),
    liveReader: {
      isConfigured: () => true,
      readLiveSnapshot: async () => ({
        contacts: DEMO_CONTACTS.slice(0, 1),
        orders: DEMO_ORDERS,
        referenceDate: DEMO_TODAY,
      }),
    },
  };
  const result = await listCrmCustomers({ source: 'org' }, ports);
  assert.equal(result.ok, true);
  assert.equal(result.data.source, 'org');
  assert.equal(result.data.customers.length, 1);
});

test('createOwnerTask rejects invalid contactId in org mode before calling reader', async () => {
  const ports = {
    ...demoPorts(),
    liveReader: {
      isConfigured: () => true,
      readLiveSnapshot: async () => {
        throw new Error('must not read before validating contact id');
      },
    },
  };
  const result = await createOwnerTask({ source: 'org', contactId: 'not-a-sf-id' }, ports);
  assert.equal(result.ok, false);
  assert.equal(result.status, 400);
  assert.equal(result.code, 'invalid_contact');
});

test('createOwnerTask simulates owner task in demo mode for actionable customer', async () => {
  const list = await listCrmCustomers({ source: 'demo' }, demoPorts());
  assert.equal(list.ok, true);
  const actionable = list.data.customers.find(
    (c) => c.facts.recommendedAction === 'friendly_nudge' || c.facts.recommendedAction === 'concierge_human',
  );
  assert.ok(actionable, 'expected at least one actionable demo customer');

  const res = await createOwnerTask({ source: 'demo', contactId: actionable.contactId }, demoPorts());
  assert.equal(res.ok, true);
  assert.equal(res.data.simulated, true);
  assert.ok(res.data.task.Subject);
});

test('Clean Architecture dependency rule: application layer has zero framework or adapter imports', async () => {
  const appDirs = ['ports', 'useCases'];
  for (const sub of appDirs) {
    const dir = path.join(rootDir, 'src', 'application', sub);
    const files = await readdir(dir);
    for (const file of files) {
      if (!file.endsWith('.ts')) continue;
      const source = await readFile(path.join(dir, file), 'utf8');
      assert.doesNotMatch(source, /from ['"](express|react|@google\/genai)['"]/, `${file} must not import frameworks`);
      assert.doesNotMatch(source, /from ['"].*\/adapters\//, `${file} must not depend on outer adapters`);
      assert.doesNotMatch(source, /process\.env/, `${file} must not read process.env directly`);
    }
  }
});

test('Humble Views: SalesforceView and TrainingView do not call fetch directly', async () => {
  for (const view of ['SalesforceView.tsx', 'TrainingView.tsx']) {
    const source = await readFile(path.join(rootDir, 'src', 'components', view), 'utf8');
    assert.doesNotMatch(source, /\bfetch\(/, `${view} should delegate network calls to an injected client port`);
  }
});
