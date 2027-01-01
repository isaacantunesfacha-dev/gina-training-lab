import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import {
  importPurchaseCsv,
  normalizeHeader,
  parseAmount,
  parseFlexibleDate,
  renderQueueCsv,
  renderQueueHtml,
  renderQueueMarkdown,
  renderQueueWhatsApp,
  localizeReport,
} from '../src/integrations/csv/purchaseCsv.ts';
import { evaluateDeterministicCrm } from '../src/utils/crmMath.ts';
import { RuleMessages } from '../src/utils/ruleMessages.ts';
import { importHubSpotDataset } from '../src/integrations/hubspot/toGina.ts';

const TODAY = new Date('2026-10-19T00:00:00Z');

const header = 'cliente_id,nome,consentimento,data_compra,valor,contatos_ignorados,observacoes';

function csv(...rows) {
  return [header, ...rows].join('\n');
}

const proofHeader = 'cliente_id,nome,consentimento,consent_proof_at,consent_proof_text,data_compra,valor,contatos_ignorados,observacoes';

function proofCsv(...rows) {
  return [proofHeader, ...rows].join('\n');
}

test('parses PT headers, Brazilian dates, comma decimals and quoted fields', () => {
  assert.equal(normalizeHeader('Observações'), 'observacoes');
  assert.equal(normalizeHeader('Data da Compra'), 'data_da_compra');
  assert.equal(parseFlexibleDate('01/10/2026'), '2026-10-01');
  assert.equal(parseFlexibleDate('2026-10-01T12:00:00Z'), '2026-10-01');
  assert.equal(parseFlexibleDate('31/02/2026'), null);
  assert.equal(parseFlexibleDate('2028-02-29'), '2028-02-29');
  assert.equal(parseAmount('1.234,50'), 1234.5);
  assert.equal(parseAmount('28,50'), 28.5);
  assert.equal(parseAmount('1,234.56'), 1234.56);
  assert.equal(parseAmount(''), 0);

  const result = importPurchaseCsv(csv(
    'c-1,"Silva, Ana",sim,01/10/2026,"1.234,50",0,"nota, com vírgula"',
    'c-1,"Silva, Ana",sim,11/10/2026,100.00,0,',
  ), { today: TODAY });

  assert.equal(result.queue.customerCount, 1);
  const item = result.queue.silent[0] ?? result.queue.actionable[0] ?? result.queue.blocked[0];
  assert.equal(item.name, 'Silva, Ana');
  assert.equal(item.totalSpending, 1334.5);
  assert.equal(item.orderCount, 2);
});

test('flags deterministic delay and VIP escalation, ordering High first', () => {
  const result = importPurchaseCsv(csv(
    'c-roberto,Roberto Alves,sim,2026-07-20,120.00,0,',
    'c-roberto,Roberto Alves,sim,2026-08-03,120.00,0,',
    'c-roberto,Roberto Alves,sim,2026-08-17,120.00,0,',
    'c-roberto,Roberto Alves,sim,2026-08-31,120.00,0,',
    'c-roberto,Roberto Alves,sim,2026-09-14,120.00,0,',
    'c-ana,Ana Lima,sim,2026-08-24,28.50,0,',
    'c-ana,Ana Lima,sim,2026-09-03,28.50,0,',
    'c-ana,Ana Lima,sim,2026-09-13,28.50,0,',
    'c-ana,Ana Lima,sim,2026-09-23,28.50,0,',
    'c-ana,Ana Lima,sim,2026-10-03,28.50,0,',
    'c-bruno,Bruno Dias,sim,2026-09-01,200.00,0,',
    'c-bruno,Bruno Dias,sim,2026-09-11,200.00,0,',
    'c-carla,Carla Souza,sim,2026-09-20,25.00,0,',
  ), { today: TODAY });

  assert.deepEqual(result.errors, []);
  assert.equal(result.queue.customerCount, 4);
  assert.equal(result.queue.actionable.length, 3);
  assert.equal(result.queue.actionable[0].customerId, 'c-roberto');
  assert.equal(result.queue.actionable[0].classification, 'vip_delayed');
  assert.equal(result.queue.actionable[0].priority, 'High');
  assert.match(result.queue.actionable[0].task.Subject, /contato pessoal com cliente VIP/);
  assert.equal(result.queue.actionable[1].customerId, 'c-ana');
  assert.equal(result.queue.actionable[1].classification, 'delay');
  assert.equal(result.queue.actionable[1].priority, 'Normal');
  assert.equal(result.queue.actionable[2].customerId, 'c-carla');
  assert.equal(result.queue.actionable[2].classification, 'new_customer');
  assert.equal(result.queue.silent[0].customerId, 'c-bruno');
  assert.equal(result.queue.silent[0].classification, 'dormant');
});

test('fails closed on revoked consent and conflicting consent rows', () => {
  const result = importPurchaseCsv(csv(
    'c-carlos,Carlos Nunes,nao,2026-09-10,50.00,0,"pediu para sair"',
    'c-carlos,Carlos Nunes,sim,2026-09-20,50.00,0,',
    'c-pedro,Pedro Santos,,2026-09-05,20.00,0,',
  ), { today: TODAY });

  assert.equal(result.queue.actionable.length, 0);
  const blocked = Object.fromEntries(result.queue.blocked.map((item) => [item.customerId, item]));
  assert.equal(blocked['c-carlos'].consent, 'revoked');
  assert.equal(blocked['c-pedro'].consent, 'missing');
  assert.ok(result.queue.warnings.some((warning) => /conflitantes/.test(warning.message)));
  assert.match(renderQueueMarkdown(result), /A Gina não envia mensagens/);
});

test('removes exact duplicate rows and warns', () => {
  const result = importPurchaseCsv(csv(
    'c-dup,Duplicado,sim,2026-10-01,30.00,0,',
    'c-dup,Duplicado,sim,2026-10-01,30.00,0,',
  ), { today: TODAY });
  assert.equal(result.queue.customerCount, 1);
  const item = [...result.queue.actionable, ...result.queue.silent][0];
  assert.equal(item.orderCount, 1);
  assert.ok(result.queue.warnings.some((warning) => /duplicada/.test(warning.message)));
});

test('reports invalid rows and keeps valid ones with skip-invalid', () => {
  const input = csv(
    'c-ok,Ok,sim,2026-10-01,10.00,0,',
    'c-bad,Bad,sim,31/02/2026,10.00,0,',
  );
  const strict = importPurchaseCsv(input, { today: TODAY });
  assert.equal(strict.errors.length, 1);
  assert.match(strict.errors[0].message, /Data de compra inválida/);

  const lenient = importPurchaseCsv(input, { today: TODAY, skipInvalid: true });
  assert.equal(lenient.errors.length, 1);
  assert.equal(lenient.queue.customerCount, 1);
  assert.equal(lenient.skippedRows, 1);
});

test('routes future purchase dates to data issues, not to the queue', () => {
  const result = importPurchaseCsv(csv(
    'c-future,Futuro,sim,2027-01-01,10.00,0,',
  ), { today: TODAY });
  assert.equal(result.queue.actionable.length, 0);
  assert.equal(result.queue.dataIssues.length, 1);
  assert.equal(result.queue.dataIssues[0].classification, 'invalid_input');
});

test('renders actionable CSV with owner task subject and no customer messaging', () => {
  const result = importPurchaseCsv(csv(
    'c-1,Ana,sim,2026-08-24,28.50,0,',
    'c-1,Ana,sim,2026-09-03,28.50,0,',
    'c-1,Ana,sim,2026-09-13,28.50,0,',
    'c-1,Ana,sim,2026-09-23,28.50,0,',
    'c-1,Ana,sim,2026-10-03,28.50,0,',
    'c-2,Bruno,sim,2026-09-01,200.00,0,',
    'c-2,Bruno,sim,2026-09-11,200.00,0,',
    'c-3,Carla,sim,2026-09-20,25.00,0,',
    'c-4,Dora,sim,2026-09-01,500.00,0,',
    'c-4,Dora,sim,2026-09-11,500.00,0,',
    'c-4,Dora,sim,2026-09-21,500.00,0,',
  ), { today: TODAY });

  const csvOut = renderQueueCsv(result);
  assert.match(csvOut, /^priority,customer_id,name,classification/);
  assert.match(csvOut, /Normal,c-1,Ana,delay,friendly_nudge,granted/);
  assert.match(csvOut, /Gina: aprovar lembrete amigável/);
  assert.doesNotMatch(csvOut, /whatsapp|enviar mensagem/i);
});

test('require-proof fails closed when granted consent lacks date + text', () => {
  const input = proofCsv(
    'c-sem-prova,Ana,sim,,,2026-10-01,10.00,0,',
    'c-com-prova,Bia,sim,2026-09-01,"aceitou o termo de contato",2026-10-01,10.00,0,',
  );
  const result = importPurchaseCsv(input, { today: TODAY, requireConsentProof: true });
  assert.equal(result.queue.blocked.length, 1);
  assert.equal(result.queue.blocked[0].customerId, 'c-sem-prova');
  assert.equal(result.queue.blocked[0].consent, 'missing');
  assert.ok(result.queue.warnings.some((warning) => /sem prova completa/.test(warning.message)));
  assert.equal(result.queue.actionable.length, 1);
  assert.equal(result.queue.actionable[0].customerId, 'c-com-prova');
});

test('HTML report escapes untrusted names and keeps the no-message invariant', () => {
  const input = csv(
    'c-x,"<script>alert(1)</script>",sim,2026-10-01,10.00,0,',
  );
  const result = importPurchaseCsv(input, { today: TODAY });
  const html = renderQueueHtml(result);
  assert.doesNotMatch(html, /<script>alert\(1\)<\/script>/);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.match(html, /A Gina não envia mensagens/);
  const whatsapp = renderQueueWhatsApp(result);
  assert.match(whatsapp, /A Gina não envia mensagens/);
  assert.match(whatsapp, /fila de revisão/);
});

test('pet shop sample stays a valid, deterministic demo (default and require-proof)', () => {
  const csvText = readFileSync(new URL('../playground/petshop-exemplo.csv', import.meta.url), 'utf8');
  const result = importPurchaseCsv(csvText, { today: TODAY });
  assert.deepEqual(result.errors, []);
  assert.equal(result.queue.customerCount, 9);
  assert.equal(result.queue.actionable.length, 4);
  assert.equal(result.queue.blocked.length, 2);
  assert.equal(result.queue.silent.length, 3);
  assert.equal(result.queue.actionable[0].customerId, 'c-roberto');
  assert.equal(result.queue.actionable[0].classification, 'vip_delayed');
  assert.equal(result.queue.actionable[0].priority, 'High');

  const strict = importPurchaseCsv(csvText, { today: TODAY, requireConsentProof: true });
  assert.equal(strict.queue.blocked.length, 3);
  assert.ok(strict.queue.blocked.some((item) => item.customerId === 'c-semprova'));
});

const ENGLISH_FIXTURE = [
  'customer_id,name,consent,consent_proof_at,consent_proof_text,purchase_date,amount,ignored_contacts',
  ...['2026-08-01', '2026-08-21', '2026-09-10'].map((d) => `vip,Vip,granted,2026-01-01,ok,${d},900,0`),
  ...['2026-08-20', '2026-09-09'].map((d) => `late,Late,granted,2026-01-01,ok,${d},1,0`),
  ...['2026-09-28', '2026-10-15'].map((d) => `ontime,Ontime,granted,2026-01-01,ok,${d},10,0`),
  ...['2026-01-01', '2026-01-11'].map((d) => `dormant,Dormant,granted,2026-01-01,ok,${d},10,0`),
  ...['2026-09-01', '2026-10-01'].map((d) => `ignored,Ignored,granted,2026-01-01,ok,${d},10,3`),
  'new,New,granted,2026-01-01,ok,2026-10-10,10,0',
  'single,Single,granted,2026-01-01,ok,2026-07-01,10,0',
  'single,Single,granted,2026-01-01,ok,2026-07-01,10,0',
  'noproof,Noproof,granted,,,2026-10-01,10,0',
  'out,Out,opt_out,,,2026-10-01,10,0',
  'mixed,Mixed,granted,2026-01-01,ok,2026-09-01,10,0',
  'mixed,Mixed,opt_out,2026-01-01,ok,2026-10-01,10,0',
  'odd,Odd,perhaps,bad-date,ok,2026-10-01,,0',
  ',Nobody,granted,,,2026-10-01,10,0',
  'baddate,Baddate,granted,,,31/31/2026,10,0',
  'badamount,Badamount,granted,,,2026-10-01,abc,0',
  'badcount,Badcount,granted,,,2026-10-01,10,x',
].join('\n');

function portugueseDump() {
  const today = TODAY;
  const cases = [
    ['invalid_spending', { orderDates: ['2026-10-01'], currentDate: today, historicalSpending: -1, consent: 'granted' }],
    ['revoked', { orderDates: ['2026-10-01'], currentDate: today, consent: 'revoked' }],
    ['missing', { orderDates: ['2026-10-01'], currentDate: today, consent: 'missing' }],
    ['incomplete', { orderDates: [], currentDate: today, consent: 'granted' }],
    ['bad_date', { orderDates: ['not-a-date'], currentDate: today, consent: 'granted' }],
    ['future', { orderDates: ['2027-01-01'], currentDate: today, consent: 'granted' }],
    ['ignored', { orderDates: ['2026-09-01', '2026-10-01'], currentDate: today, consent: 'granted', recentIgnoredContacts: 3 }],
    ['ignored_vip', { orderDates: ['2026-09-01', '2026-10-01'], currentDate: today, consent: 'granted', recentIgnoredContacts: 5, isVipTier: true }],
    ['new_one', { orderDates: ['2026-10-10'], currentDate: today, consent: 'granted' }],
    ['new_two_same_day', { orderDates: ['2026-10-10', '2026-10-10'], currentDate: today, consent: 'granted' }],
    ['oneoff', { orderDates: ['2026-07-01'], currentDate: today, consent: 'granted' }],
    ['dormant', { orderDates: ['2026-01-01', '2026-01-11'], currentDate: today, consent: 'granted' }],
    ['dormant_vip', { orderDates: ['2026-01-01', '2026-01-11'], currentDate: today, consent: 'granted', isVipTier: true }],
    ['vip_delay', { orderDates: ['2026-08-01', '2026-08-21', '2026-09-10'], currentDate: today, consent: 'granted', isVipTier: true }],
    ['in_rhythm', { orderDates: ['2026-09-28', '2026-10-15'], currentDate: today, consent: 'granted' }],
    ['delay', { orderDates: ['2026-08-20', '2026-09-09'], currentDate: today, consent: 'granted' }],
  ];
  const report = importPurchaseCsv(ENGLISH_FIXTURE, { today, requireConsentProof: true });
  const pet = importPurchaseCsv(readFileSync(new URL('../playground/petshop-exemplo.csv', import.meta.url), 'utf8'), { today });
  const hubspot = importHubSpotDataset(JSON.parse(readFileSync(new URL('../playground/hubspot-exemplo.json', import.meta.url), 'utf8')), { today });
  return {
    rules: Object.fromEntries(cases.map(([name, input]) => [name, evaluateDeterministicCrm(input).explanation])),
    reasons: [...report.queue.actionable, ...report.queue.blocked, ...report.queue.silent, ...report.queue.dataIssues].map((i) => i.reason),
    warnings: report.queue.warnings.map((w) => w.message),
    errors: report.errors.map((e) => e.message),
    markdown: renderQueueMarkdown(report),
    html: renderQueueHtml(report),
    csv: renderQueueCsv(report),
    whatsapp: renderQueueWhatsApp(report),
    petMarkdown: renderQueueMarkdown(pet),
    petHtml: renderQueueHtml(pet),
    broken: ['', 'name\nAna', 'customer_id,purchase_date\na,"2026-10-01', 'foo,bar\n1,2'].map((t) => importPurchaseCsv(t, { today }).errors.map((e) => e.message)),
    hubspotWarnings: hubspot.queue.warnings.map((w) => w.message),
    hubspotErrors: hubspot.errors.map((e) => e.message),
    hubspotMarkdown: renderQueueMarkdown(hubspot),
  };
}

test('Portuguese rule and report output stays byte-for-byte the same', () => {
  const expected = JSON.parse(readFileSync(new URL('./fixtures/portuguese-output.json', import.meta.url), 'utf8'));
  assert.deepEqual(portugueseDump(), expected);
});

test('every rule and notice code has a message in both language tables', () => {
  const tables = RuleMessages.tables();
  const sample = {
    recencyDays: 12, medianIntervalDays: 10, ratio: 1.2, frequency: 2, ignoredContacts: 3, isVip: true,
    date: '2026-10-01', column: 'cliente_id/customer_id', value: 'x', customerId: 'c-1', resolved: 'revoked',
    dealId: 'd1', contactId: 'c1', count: 2, stages: 'closedwon', amount: '10', closedate: 'bad',
  };
  assert.deepEqual(Object.keys(tables.reasons.pt).sort(), Object.keys(tables.reasons.en).sort());
  assert.deepEqual(Object.keys(tables.notices.pt).sort(), Object.keys(tables.notices.en).sort());
  assert.deepEqual([...RuleMessages.REASON_CODES].sort(), Object.keys(tables.reasons.pt).sort());
  assert.deepEqual([...RuleMessages.NOTICE_CODES].sort(), Object.keys(tables.notices.pt).sort());
  for (const code of RuleMessages.REASON_CODES) {
    for (const lang of ['pt', 'en']) {
      const text = RuleMessages.reason(code, sample, lang);
      assert.equal(typeof text, 'string');
      assert.ok(text.length > 0, `${lang} reason ${code}`);
    }
  }
  for (const code of RuleMessages.NOTICE_CODES) {
    for (const lang of ['pt', 'en']) {
      const text = RuleMessages.notice(code, sample, lang);
      assert.equal(typeof text, 'string');
      assert.ok(text.length > 0, `${lang} notice ${code}`);
    }
  }
});

test('the English report leaves no Portuguese in reasons, tasks or notices', () => {
  const report = importPurchaseCsv(ENGLISH_FIXTURE, { today: new Date(Date.UTC(2026, 9, 19)), requireConsentProof: true });
  const english = localizeReport(report, 'en');
  const groups = ['actionable', 'blocked', 'silent', 'dataIssues'];
  const items = groups.flatMap((g) => english.queue[g]);
  assert.deepEqual(groups.map((g) => english.queue[g].length), groups.map((g) => report.queue[g].length));
  for (const kind of ['vip_delayed', 'delay', 'in_rhythm', 'dormant', 'new_customer', 'oneoff_delayed', 'governance_violation']) {
    assert.ok(items.some((i) => i.classification === kind), `fixture must cover ${kind}`);
  }
  const notices = [...english.queue.warnings, ...english.errors];
  assert.ok(notices.length >= 8, 'fixture must raise the import notices');
  const original = new Set([...report.queue.warnings, ...report.errors].map((n) => n.message));
  for (const n of notices) assert.equal(original.has(n.message), false, `not translated: ${n.message}`);
  for (const broken of ['', 'name\nAna', 'customer_id,purchase_date\na,"2026-10-01']) {
    const bad = localizeReport(importPurchaseCsv(broken, { today: new Date(Date.UTC(2026, 9, 19)) }), 'en');
    for (const e of bad.errors) {
      assert.ok(e.code, e.message);
      assert.notEqual(e.message, RuleMessages.notice(e.code, e.params, 'pt'), e.message);
    }
  }
  const text = [
    ...items.map((i) => `${i.reason} ${i.task?.Subject ?? ''}`), ...notices.map((n) => n.message),
    renderQueueHtml(report, 'en'), renderQueueWhatsApp(report, 20, 'en'),
  ].join('\n');
  assert.doesNotMatch(text, /[ãõçáéíóúâêô]|\b(cliente|dias|compra|dono|ritmo|nenhum|fila|para|não|com)\b/i);
  assert.match(renderQueueHtml(report), /fila de revisão/, 'Portuguese stays the default');
});
