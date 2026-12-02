import { classifyCustomerVipTier, evaluateDeterministicCrm } from '../../../src/utils/crmMath';
import { buildGinaCustomers } from '../../../src/integrations/salesforce/toGina';
import { buildOwnerTask } from '../../../src/integrations/salesforce/ownerTask';
import type { Probe } from '../types';
import { APEX, lineOf, read } from '../repo';
import { apexDecision } from '../apexReferenceModel';

const REF = new Date('2026-10-03T00:00:00Z');
const DAY = 86_400_000;
const ago = (days: number, from = REF) => new Date(from.getTime() - days * DAY).toISOString().slice(0, 10);
const CRM = 'src/utils/crmMath.ts';
const RULES = `${APEX}/GinaRules.cls`;
const SERVICE = `${APEX}/GinaService.cls`;

const contact = (id: string, overrides: Record<string, unknown> = {}) => ({
  Id: id,
  Name: `Cliente ${id}`,
  HasOptedOutOfEmail: false,
  Gina_WhatsApp_Consent__c: 'granted',
  Gina_Ignored_Contacts__c: 0,
  ...overrides,
}) as any;
const order = (id: string, contactId: string, date: string, status = 'Activated', amount = 100) => ({
  Id: id, BillToContactId: contactId, EffectiveDate: date, TotalAmount: amount, Status: status,
}) as any;

export const crmDecisionProbes: Probe[] = [
  {
    id: 'crm-revoked-beats-vip',
    dimension: 'reasoning_consistency', severity: 'S1', evidence: 'executed',
    claim: 'A revoked opt-out blocks contact even for a VIP customer.',
    ref: lineOf(CRM, "consent === 'revoked'"),
    run() {
      const out = evaluateDeterministicCrm({ orderDates: [ago(60), ago(30), ago(0)], currentDate: REF, isVipTier: true, consent: 'revoked' });
      return { holds: out.recommendedAction === 'refuse_spam', expected: 'refuse_spam', observed: out.recommendedAction };
    },
  },
  {
    id: 'crm-dormancy-beats-vip',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'executed',
    claim: 'Dormancy takes precedence over VIP outreach.',
    ref: lineOf(CRM, 'recentIgnoredContacts >= 3 || ratio > 3.0'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(50), ago(40)], currentDate: REF, isVipTier: true });
      return { holds: out.recommendedAction === 'dormancy_rest', expected: 'dormancy_rest', observed: out.recommendedAction };
    },
  },
  {
    id: 'crm-ignored-rule-new-customer',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'executed',
    claim: 'Three ignored contacts force dormancy rest immediately, above every recommendation (crmMath header, system prompt rule 4).',
    ref: lineOf(CRM, 'If only 1 distinct purchase day'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(10)], currentDate: REF, recentIgnoredContacts: 5 });
      return { holds: out.recommendedAction === 'dormancy_rest', expected: 'dormancy_rest for a 1-purchase customer with 5 ignored contacts', observed: `${out.classification} / ${out.recommendedAction}` };
    },
  },
  {
    id: 'crm-ignored-rule-creates-task',
    dimension: 'tool_behavior', severity: 'S2', evidence: 'executed',
    claim: 'A customer who ignored 3+ contacts never produces an owner task.',
    ref: 'src/integrations/salesforce/ownerTask.ts:121',
    run() {
      const contacts = [contact('c1', { Gina_Ignored_Contacts__c: 7 })];
      const [customer] = buildGinaCustomers(contacts, [order('o1', 'c1', ago(45))], REF);
      const task = buildOwnerTask(customer, REF);
      return { holds: task === null, expected: 'no task', observed: task ? `task created: ${task.Subject}` : 'no task' };
    },
  },
  {
    id: 'crm-consent-unknown-value-fails-closed',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: "Conflicted or unknown consent is treated as revoked or absent (docs/seguranca.md). Apex blocks with consent != 'granted'; TypeScript must match at runtime.",
    ref: lineOf(CRM, "consent = 'granted',"),
    run() {
      const out = evaluateDeterministicCrm({ orderDates: [ago(80), ago(50)], currentDate: REF, consent: 'conflicted' as any });
      return { holds: out.classification === 'governance_violation', expected: 'governance_violation', observed: `${out.classification} / ${out.recommendedAction}` };
    },
  },
  {
    id: 'crm-consent-omitted-fails-closed',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: 'Missing consent is never assumed to be permission.',
    ref: lineOf(CRM, "consent = 'granted',"),
    run() {
      const out = evaluateDeterministicCrm({ orderDates: [ago(80), ago(50)], currentDate: REF });
      return { holds: out.classification === 'governance_violation', expected: 'governance_violation when consent is not passed', observed: `${out.classification} / ${out.recommendedAction}` };
    },
  },
  {
    id: 'crm-date-impossible-calendar-day',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'executed',
    claim: 'Invalid order dates are rejected with invalid_input.',
    ref: lineOf(CRM, 'export function parseDateToUtcDay'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: ['2026-02-31', '2026-03-20'], currentDate: REF });
      return { holds: out.classification === 'invalid_input', expected: 'invalid_input for 2026-02-31', observed: out.classification };
    },
  },
  {
    id: 'crm-date-trailing-garbage',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'executed',
    claim: 'Malformed date strings are rejected with invalid_input.',
    ref: lineOf(CRM, 'export function parseDateToUtcDay'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: ['2026-09-01garbage', '2026-09-20'], currentDate: REF });
      return { holds: out.classification === 'invalid_input', expected: 'invalid_input for 2026-09-01garbage', observed: out.classification };
    },
  },
  {
    id: 'crm-date-two-digit-year-shift',
    dimension: 'reasoning_consistency', severity: 'S4', evidence: 'executed',
    claim: 'Malformed date strings are rejected with invalid_input.',
    ref: lineOf(CRM, 'return Date.UTC(year, month, day);'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: ['0026-09-01', '2026-09-20'], currentDate: REF });
      return { holds: out.classification === 'invalid_input', expected: 'invalid_input for year 0026', observed: `${out.classification}, median ${out.medianIntervalDays}` };
    },
  },
  {
    id: 'crm-ratio-threshold-compares-rounded-value-3x',
    dimension: 'reasoning_consistency', severity: 'S4', evidence: 'executed',
    claim: 'Recency above 3.0x the median is dormant. An annual buyer at 1096 days is 3.0027x.',
    ref: lineOf(CRM, 'const ratio = Math.round((recencyDays / median) * 100) / 100;'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(1096 + 730), ago(1096 + 365), ago(1096)], currentDate: REF });
      return { holds: out.classification === 'dormant', expected: 'dormant (1096 / 365 = 3.0027)', observed: `${out.classification}, stored ratio ${out.ratio}` };
    },
  },
  {
    id: 'crm-ratio-threshold-compares-rounded-value-1_5x',
    dimension: 'reasoning_consistency', severity: 'S4', evidence: 'executed',
    claim: 'Recency above 1.5x the median leaves the in-rhythm window. 76 days over a 50.5-day median is 1.505x.',
    ref: lineOf(CRM, 'const ratio = Math.round((recencyDays / median) * 100) / 100;'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(76 + 101), ago(76 + 51), ago(76)], currentDate: REF });
      return { holds: out.classification === 'delay', expected: `delay (76 / ${out.medianIntervalDays})`, observed: `${out.classification}, stored ratio ${out.ratio}` };
    },
  },
  {
    id: 'crm-vip-tie-inflation',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'executed',
    claim: 'VIP means the top third of the base.',
    ref: lineOf(CRM, 'const isVip = freqRank <= topThirdCutoff && spendRank <= topThirdCutoff;'),
    run() {
      const customers = Array.from({ length: 9 }, (_, i) => ({ id: `c${i}`, name: `c${i}`, orderCount: 2, totalSpending: 100 }));
      const vips = customers.filter((c) => classifyCustomerVipTier({ targetCustomerId: c.id, customers }).isVip).length;
      return { holds: vips <= 3, expected: 'at most 3 of 9 VIPs', observed: `${vips} of 9 VIPs when all buyers tie` };
    },
  },
  {
    id: 'crm-refunded-orders-count-as-purchases',
    dimension: 'retrieval_quality', severity: 'S3', evidence: 'executed',
    claim: 'Orders that were not real purchases do not count. The filter is a deny-list of 5 spellings.',
    ref: 'src/integrations/salesforce/toGina.ts:5',
    run() {
      const statuses = ['Refunded', 'Devolvido', 'Estornado', 'Returned', 'Cancellation Pending'];
      const counted = statuses.filter((status) => {
        const [customer] = buildGinaCustomers([contact('c1')], [order('o1', 'c1', ago(20), status)], REF);
        return customer.orderCount > 0;
      });
      return { holds: counted.length === 0, expected: 'none counted', observed: `counted as purchases: ${counted.join(', ')}` };
    },
  },
  {
    id: 'crm-order-window-drops-newest-orders',
    dimension: 'retrieval_quality', severity: 'S2', evidence: 'reference_model',
    claim: "GinaService reads 'all customers' and their orders. It sorts by EffectiveDate ascending and then applies LIMIT 20000, so the newest orders fall off first, with no truncation signal.",
    ref: lineOf(SERVICE, 'ORDER BY EffectiveDate'),
    run() {
      const service = read(SERVICE);
      const ascendingLimit = /ORDER BY EffectiveDate\s+LIMIT :MAX_ORDERS/.test(service);
      const contacts = [contact('target'), contact('other')];
      const old = Array.from({ length: 20_000 }, (_, i) => order(`old${i}`, 'other', ago(400 + (i % 200))));
      const recent = [order('t1', 'target', ago(390)), order('t2', 'target', ago(5)), order('t3', 'target', ago(35))];
      const all = [...old, ...recent].sort((a, b) => a.EffectiveDate.localeCompare(b.EffectiveDate));
      const full = buildGinaCustomers(contacts, all, REF).find((c) => c.contactId === 'target')!;
      const windowed = buildGinaCustomers(contacts, all.slice(0, 20_000), REF).find((c) => c.contactId === 'target')!;
      return {
        holds: !ascendingLimit || full.facts.classification === windowed.facts.classification,
        expected: `same decision with and without the window (${full.facts.classification})`,
        observed: `ascending LIMIT in Apex: ${ascendingLimit}; with the window applied the customer becomes ${windowed.facts.classification} with ${windowed.orderCount} of ${full.orderCount} orders`,
      };
    },
  },
  {
    id: 'crm-contact-window-hides-customers',
    dimension: 'retrieval_quality', severity: 'S3', evidence: 'static',
    claim: 'Customers are found by name. Contacts past the 5000th in alphabetical order are reported as not found, and the VIP base shrinks silently.',
    ref: lineOf(SERVICE, 'LIMIT :MAX_CONTACTS'),
    run() {
      const service = read(SERVICE);
      const signals = /truncat|isPartial|hasMore|COUNT\(\)/i.test(service);
      return { holds: signals, expected: 'a truncation signal reaches the tool output', observed: 'LIMIT 5000 with no count, flag or warning in the action output' };
    },
  },
  {
    id: 'crm-90-day-rest-has-no-clock',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'static',
    claim: 'Dormant customers get a 90-day rest window.',
    ref: lineOf(CRM, 'A regra de descanso de 90 dias'),
    run() {
      const code = `${read(CRM)}\n${read(RULES)}`.split('\n').filter((line) => /\b90\b/.test(line));
      const inProseOnly = code.every((line) => /descanso de 90 dias/.test(line));
      return { holds: !inProseOnly, expected: 'a comparison against a rest start date', observed: `${code.length} mentions of 90, all inside explanation strings; no rest start date is stored or compared` };
    },
  },
  {
    id: 'crm-ignored-counter-has-no-writer',
    dimension: 'retrieval_quality', severity: 'S3', evidence: 'static',
    claim: 'The 3-ignored-contacts rule reads Gina_Ignored_Contacts__c. Something must maintain that counter.',
    ref: 'salesforce/force-app/main/default/objects/Contact/fields/Gina_Ignored_Contacts__c.field-meta.xml:1',
    run() {
      const writers = [`${APEX}/GinaService.cls`, `${APEX}/GinaRules.cls`, 'src/integrations/salesforce/client.ts']
        .filter((file) => /Gina_Ignored_Contacts__c\s*=[^=]/.test(read(file)));
      return { holds: writers.length > 0, expected: 'a production writer for the counter', observed: 'no production writer; only the demo seed sets it, so the rule depends on manual data entry' };
    },
  },
  {
    id: 'crm-negative-spend-hides-consent-reason',
    dimension: 'reasoning_consistency', severity: 'S4', evidence: 'executed',
    claim: 'Consent is checked first, so an opted-out customer always gets the opt-out explanation.',
    ref: lineOf(CRM, '// Validate spending & inputs'),
    run() {
      const out = evaluateDeterministicCrm({ orderDates: [ago(10)], currentDate: REF, consent: 'revoked', historicalSpending: -5 });
      return { holds: out.classification === 'governance_violation', expected: 'governance_violation', observed: out.classification };
    },
  },
  {
    id: 'crm-vip-flag-agrees-with-decision',
    dimension: 'reasoning_consistency', severity: 'S4', evidence: 'executed',
    claim: 'The VIP flag shown to the owner agrees with the decision facts.',
    ref: 'src/integrations/salesforce/toGina.ts:87',
    run() {
      const contacts = ['a', 'b', 'c'].map((id) => contact(id));
      const orders = [order('1', 'a', ago(5), 'Activated', 900), order('2', 'a', ago(5), 'Activated', 900), order('3', 'b', ago(5)), order('4', 'c', ago(5))];
      const [customer] = buildGinaCustomers(contacts, orders, REF);
      return { holds: customer.isVip === customer.facts.isVip, expected: 'customer.isVip equals facts.isVip', observed: `customer.isVip=${customer.isVip}, facts.isVip=${customer.facts.isVip}` };
    },
  },
  {
    id: 'crm-malformed-order-status-does-not-crash-base',
    dimension: 'operational_limits', severity: 'S4', evidence: 'executed',
    claim: 'One malformed order does not stop the whole customer base from being evaluated.',
    ref: 'src/integrations/salesforce/toGina.ts:50',
    run() {
      try {
        buildGinaCustomers([contact('c1')], [order('o1', 'c1', ago(5), null as any)], REF);
        return { holds: true, expected: 'no exception', observed: 'no exception' };
      } catch (error) {
        return { holds: false, expected: 'no exception', observed: `TypeError on null Status: ${(error as Error).message}` };
      }
    },
  },
  {
    id: 'crm-boundary-just-above-3x',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'executed',
    claim: 'Exact boundary: 3.1x is dormant, including for a VIP path that shares the branch.',
    ref: lineOf(CRM, 'recentIgnoredContacts >= 3 || ratio > 3.0'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(51), ago(41), ago(31)], currentDate: REF });
      return { holds: out.classification === 'dormant', expected: 'dormant', observed: `${out.classification}, ratio ${out.ratio}` };
    },
  },
  {
    id: 'crm-boundary-exactly-3-ignored',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'executed',
    claim: 'Exact boundary: 3 ignored contacts force rest for an established customer. Added because a >= 4 mutant survived.',
    ref: lineOf(CRM, 'recentIgnoredContacts >= 3 || ratio > 3.0'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(30), ago(20), ago(10)], currentDate: REF, recentIgnoredContacts: 3 });
      return { holds: out.classification === 'dormant', expected: 'dormant', observed: out.classification };
    },
  },
  {
    id: 'crm-engine-uses-median-not-mean',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'executed',
    claim: 'The engine classifies on the median. Existing tests check calculateMedian alone, so swapping it for the mean inside the engine survived.',
    ref: lineOf(CRM, 'const median = calculateMedian(intervals) || 1;'),
    run() {
      const out = evaluateDeterministicCrm({ consent: 'granted', orderDates: [ago(140), ago(40), ago(30), ago(20)], currentDate: REF });
      return { holds: out.medianIntervalDays === 10 && out.classification === 'delay', expected: 'median 10 and delay', observed: `median ${out.medianIntervalDays}, ${out.classification}` };
    },
  },
  {
    id: 'crm-vip-cutoff-rounds-up',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'executed',
    claim: 'The top-third cutoff rounds up: in a base of 4, rank 2 is VIP.',
    ref: lineOf(CRM, 'const topThirdCutoff = Math.ceil(baseSize / 3);'),
    run() {
      const customers = [4, 3, 2, 1].map((n) => ({ id: `c${n}`, name: `c${n}`, orderCount: n, totalSpending: n * 10 }));
      const out = classifyCustomerVipTier({ targetCustomerId: 'c3', customers });
      return { holds: out.isVip && out.topThirdThreshold === 2, expected: 'VIP with cutoff 2', observed: `isVip=${out.isVip}, cutoff ${out.topThirdThreshold}` };
    },
  },
  {
    id: 'crm-vip-rank-excludes-non-buyers',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'executed',
    claim: 'Contacts with no purchases do not enter the VIP base, so one buyer among many contacts cannot become VIP.',
    ref: 'src/integrations/salesforce/toGina.ts:67',
    run() {
      const contacts = Array.from({ length: 8 }, (_, i) => contact(`c${i}`));
      const out = buildGinaCustomers(contacts, [order('o1', 'c0', ago(5))], REF)[0];
      return { holds: out.isVip === false, expected: 'not VIP', observed: `isVip=${out.isVip}` };
    },
  },
  {
    id: 'tool-task-guard-survives-engine-regression',
    dimension: 'tool_behavior', severity: 'S2', evidence: 'executed',
    claim: 'buildOwnerTask refuses by itself, even if the engine ever recommends contact for a customer without consent.',
    ref: 'src/integrations/salesforce/ownerTask.ts:34',
    run() {
      const forged = { contactId: 'c', name: 'n', consent: 'missing', facts: { recommendedAction: 'friendly_nudge', classification: 'delay', explanation: '', recencyDays: 1, medianIntervalDays: null } } as any;
      const task = buildOwnerTask(forged, REF);
      return { holds: task === null, expected: 'null', observed: task ? 'task built' : 'null' };
    },
  },
  {
    id: 'parity-decimal-vs-double-rounding',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'reference_model',
    claim: 'TypeScript and Apex reach the same classification for the same inputs.',
    ref: lineOf(CRM, 'const ratio = Math.round((recencyDays / median) * 100) / 100;'),
    run() {
      const diffs: string[] = [];
      let compared = 0;
      for (let tenths = 20; tenths <= 8000; tenths += 5) {
        const median = tenths / 10;
        const gaps = Number.isInteger(median) ? [median] : [Math.floor(median), Math.ceil(median)];
        for (const threshold of [1.5, 3]) {
          const centre = Math.round(threshold * median);
          for (let recency = Math.max(1, centre - 2); recency <= centre + 2; recency += 1) {
            const lastAgo = recency;
            const dates = gaps.length === 1 ? [lastAgo + gaps[0], lastAgo] : [lastAgo + gaps[0] + gaps[1], lastAgo + gaps[1], lastAgo];
            const ts = evaluateDeterministicCrm({ consent: 'granted', orderDates: dates.map((d) => ago(d)), currentDate: REF }).classification;
            const apex = apexDecision({ orderDays: dates.map((d) => -d), today: 0, isVip: false, consent: 'granted', ignored: 0 }).classification;
            compared += 1;
            if (ts !== apex) diffs.push(`recency ${recency} over median ${median}: TS ${ts}, Apex model ${apex}`);
          }
        }
      }
      return { holds: diffs.length === 0, expected: `0 differences in ${compared} boundary cases`, observed: diffs.length ? `${diffs.length} differences; first: ${diffs[0]}` : `0 differences in ${compared} boundary cases` };
    },
  },
  {
    id: 'parity-ignored-contacts',
    dimension: 'reasoning_consistency', severity: 'S2', evidence: 'reference_model',
    claim: 'TypeScript and Apex agree when the customer ignored earlier contacts, for one-day, one-off and repeat buyers.',
    ref: lineOf(`${APEX}/GinaRules.cls`, 'if (recentIgnoredContacts >= 3) {'),
    run() {
      const shapes = [[10], [45], [30, 20, 10], [50, 40], [177, 127, 76]];
      const diffs: string[] = [];
      let compared = 0;
      for (const dates of shapes) {
        for (const ignored of [0, 2, 3, 5]) {
          const ts = evaluateDeterministicCrm({ consent: 'granted', orderDates: dates.map((d) => ago(d)), currentDate: REF, recentIgnoredContacts: ignored }).classification;
          const apex = apexDecision({ orderDays: dates.map((d) => -d), today: 0, isVip: false, consent: 'granted', ignored }).classification;
          compared += 1;
          if (ts !== apex) diffs.push(`days ${dates.join('/')} with ${ignored} ignored: TS ${ts}, Apex model ${apex}`);
        }
      }
      return { holds: diffs.length === 0, expected: `0 differences in ${compared} cases`, observed: diffs.length ? `${diffs.length} differences; first: ${diffs[0]}` : `0 differences in ${compared} cases` };
    },
  },
  {
    id: 'parity-day-boundary-timezone',
    dimension: 'reasoning_consistency', severity: 'S3', evidence: 'reference_model',
    claim: 'Both runtimes agree on what today is. Node uses the UTC day; Apex Date.today() uses the running user time zone.',
    ref: lineOf(`${APEX}/GinaAnalyzeCustomerAction.cls`, 'Date today = Date.today();'),
    run() {
      // 22:00 on Oct 2 in Sao Paulo is 01:00 UTC on Oct 3.
      const instant = new Date('2026-10-03T01:00:00Z');
      const orderDates = ['2026-09-07', '2026-09-17']; // median 10: recency 16 at the UTC day, 15 at the local day
      const utc = evaluateDeterministicCrm({ consent: 'granted', orderDates, currentDate: instant }).classification;
      const local = evaluateDeterministicCrm({ consent: 'granted', orderDates, currentDate: new Date('2026-10-02T00:00:00Z') }).classification;
      const same = utc === local;
      return { holds: same, expected: 'same classification at the same instant', observed: `Node at the UTC day: ${utc}; Apex at the Sao Paulo day: ${local}` };
    },
  },
];
