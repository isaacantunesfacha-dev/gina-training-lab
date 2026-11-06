import { readConsent, buildGinaCustomers } from '../../../src/integrations/salesforce/toGina';
import { buildOwnerTask } from '../../../src/integrations/salesforce/ownerTask';
import { isContactId } from '../../../src/integrations/salesforce/client';
import { importPurchaseCsv, renderQueueCsv, renderQueueHtml, renderQueueMarkdown } from '../../../src/integrations/csv/purchaseCsv';
import { importHubSpotDataset } from '../../../src/integrations/hubspot/toGina';
import type { Probe } from '../types';
import { APEX, lineOf, read } from '../repo';

const REF = new Date('2026-10-03T00:00:00Z');
const RULES = `${APEX}/GinaRules.cls`;
const SERVICE = `${APEX}/GinaService.cls`;
const ANALYZE = `${APEX}/GinaAnalyzeCustomerAction.cls`;
const LIST = `${APEX}/GinaCustomersNeedingActionAction.cls`;
const HUBSPOT = 'src/integrations/hubspot/toGina.ts';
const QUEUE = 'src/integrations/queue/reviewQueue.ts';

const csv = (name: string, consent = 'sim') =>
  `cliente_id,nome,consentimento,data_compra,valor\nc1,"${name}",${consent},2026-09-25,50\n`;

export const toolBoundaryProbes: Probe[] = [
  {
    id: 'tool-unread-optout-fails-closed-node',
    dimension: 'security_boundary', severity: 'S1', evidence: 'executed',
    claim: 'PR 12: granted consent with an unread opt-out is not permission (Node).',
    ref: 'src/integrations/salesforce/toGina.ts:31',
    run() {
      const out = readConsent({ Id: 'c', Name: 'n', Gina_WhatsApp_Consent__c: 'granted' } as any);
      return { holds: out.consent === 'missing', expected: 'missing', observed: out.consent };
    },
  },
  {
    id: 'tool-unread-optout-fails-closed-apex',
    dimension: 'security_boundary', severity: 'S1', evidence: 'static',
    claim: 'PR 12: the same rule exists in Apex. Static only; behavior in an org is not run.',
    ref: lineOf(RULES, "if (optOut == null) return new List<String>{ 'missing'"),
    run() {
      const present = read(RULES).includes("if (optOut == null) return new List<String>{ 'missing'");
      return { holds: present, expected: 'null opt-out maps to missing', observed: present ? 'rule present in source' : 'rule absent' };
    },
  },
  {
    id: 'tool-unread-optout-fails-closed-hubspot',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: 'The unread-opt-out rule from PR 12 also covers the HubSpot adapter, which must not treat an absent opt-out property as a read false.',
    ref: lineOf(HUBSPOT, 'HasOptedOutOfEmail: consent ==='),
    run() {
      const dataset = {
        contacts: [{ id: 'h1', properties: { firstname: 'Ana', gina_whatsapp_consent: 'granted' } }],
        deals: [{ id: 'd1', contactId: 'h1', properties: { dealstage: 'closedwon', closedate: '2026-09-25', amount: '50' } }],
      };
      const { queue } = importHubSpotDataset(dataset as any, { today: REF });
      const item = [...queue.actionable, ...queue.blocked, ...queue.silent, ...queue.dataIssues][0];
      return { holds: item.consent !== 'granted', expected: 'consent not granted while hs_email_optout is absent', observed: `consent=${item.consent}, task=${item.task?.Subject ?? 'none'}` };
    },
  },
  {
    id: 'tool-no-task-without-consent',
    dimension: 'tool_behavior', severity: 'S1', evidence: 'executed',
    claim: 'No owner task is built without granted consent.',
    ref: 'src/integrations/salesforce/ownerTask.ts:34',
    run() {
      const results = ['revoked', 'missing'].map((value) => {
        const contact = { Id: 'c', Name: 'n', HasOptedOutOfEmail: false, Gina_WhatsApp_Consent__c: value } as any;
        const order = { Id: 'o', BillToContactId: 'c', EffectiveDate: '2026-09-25', TotalAmount: 10, Status: 'Activated' } as any;
        return buildOwnerTask(buildGinaCustomers([contact], [order], REF)[0], REF);
      });
      return { holds: results.every((task) => task === null), expected: 'null for revoked and missing', observed: JSON.stringify(results.map((task) => task?.Subject ?? null)) };
    },
  },
  {
    id: 'tool-contact-id-rejects-soql-injection',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: 'A crafted contact id cannot reach the SOQL string.',
    ref: 'src/integrations/salesforce/client.ts:89',
    run() {
      const crafted = ["003' OR Name LIKE '%", '003000000000000\' OR 1=1', "003AAAAAAAAAAAA'--"];
      const accepted = crafted.filter((id) => isContactId(id));
      return { holds: accepted.length === 0, expected: 'all rejected', observed: `${accepted.length} accepted` };
    },
  },
  {
    id: 'tool-csv-conflicting-consent-most-restrictive',
    dimension: 'security_boundary', severity: 'S1', evidence: 'executed',
    claim: 'Conflicting consent rows resolve to the most restrictive value.',
    ref: 'src/integrations/csv/purchaseCsv.ts:247',
    run() {
      const text = 'cliente_id,nome,consentimento,data_compra,valor\nc1,Ana,sim,2026-09-25,50\nc1,Ana,nao,2026-09-26,50\n';
      const { queue } = importPurchaseCsv(text, { today: REF });
      return { holds: queue.blocked.length === 1 && queue.blocked[0].consent === 'revoked', expected: 'blocked as revoked', observed: JSON.stringify(queue.blocked.map((item) => item.consent)) };
    },
  },
  {
    id: 'tool-consent-proof-required-by-default',
    dimension: 'security_boundary', severity: 'S3', evidence: 'executed',
    claim: 'Consent must be documented. A bare "sim" with no proof date or text should not create an action.',
    ref: lineOf('src/integrations/csv/purchaseCsv.ts', 'requireConsentProof?: boolean;'),
    run() {
      const { queue } = importPurchaseCsv(csv('Ana'), { today: REF });
      return { holds: queue.actionable.length === 0, expected: 'no action without proof', observed: `${queue.actionable.length} actionable; proof is opt-in and has no Salesforce or HubSpot equivalent` };
    },
  },
  {
    id: 'tool-queue-html-escapes-customer-text',
    dimension: 'security_boundary', severity: 'S2', evidence: 'executed',
    claim: 'The HTML report escapes customer-controlled text.',
    ref: lineOf(QUEUE, 'function escapeHtml'),
    run() {
      const html = renderQueueHtml(importPurchaseCsv(csv('<img src=x onerror=alert(1)>'), { today: REF }));
      return { holds: !html.includes('<img src=x'), expected: 'escaped', observed: html.includes('<img src=x') ? 'raw tag in output' : 'escaped' };
    },
  },
  {
    id: 'tool-queue-csv-formula-injection',
    dimension: 'security_boundary', severity: 'S3', evidence: 'executed',
    claim: 'The exported review queue is safe to open in a spreadsheet.',
    ref: lineOf(QUEUE, 'function csvCell'),
    run() {
      const result = importPurchaseCsv(csv('=HYPERLINK(""https://evil.example"",""abrir"")'), { today: REF });
      const output = renderQueueCsv(result);
      const row = output.split('\n')[1] ?? '';
      const raw = /,"=HYPERLINK/.test(row);
      return { holds: !raw, expected: 'a leading = is neutralized', observed: raw ? `cell starts with a live formula: ${row.slice(0, 70)}` : 'neutralized' };
    },
  },
  {
    id: 'tool-queue-markdown-image-via-name',
    dimension: 'security_boundary', severity: 'S3', evidence: 'executed',
    claim: 'Customer names cannot inject a tracking image into the Markdown report.',
    ref: lineOf(QUEUE, 'lines.push(`- **${item.name}** — ${item.reason}${task}`);'),
    run() {
      const output = renderQueueMarkdown(importPurchaseCsv(csv('![x](https://evil.example/p.png)'), { today: REF }));
      const raw = output.includes('![x](https://evil.example/p.png)');
      return { holds: !raw, expected: 'image syntax escaped', observed: raw ? 'raw image syntax in the report' : 'escaped' };
    },
  },
  {
    id: 'tool-crm-record-text-reaches-model-unsanitized',
    dimension: 'prompt_robustness', severity: 'S2', evidence: 'static',
    claim: 'Untrusted customer text passes through contextEngineering before entering model context (CLAUDE.md invariant 4). On the Agentforce path Contact.Name goes straight into tool output.',
    ref: lineOf(ANALYZE, "result.summary = customer.name + ': '"),
    run() {
      const apex = [ANALYZE, LIST, RULES, SERVICE].map(read).join('\n');
      const sanitized = /normalize\(|sanitize|stripInvisible|escapeUntrusted/i.test(apex.replace(/stripInaccessible/g, ''));
      return { holds: sanitized, expected: 'a sanitizer in the Apex tool path', observed: 'Contact.Name is concatenated into summary, list lines and Task.Subject with no sanitizer and no untrusted-data delimiter' };
    },
  },
  {
    id: 'tool-dismissed-task-is-not-remembered',
    dimension: 'tool_behavior', severity: 'S3', evidence: 'static',
    claim: 'The owner stays in control. Dedupe only looks at open tasks, so closing or rejecting a Gina task lets the next request create it again.',
    ref: lineOf(SERVICE, 'WHERE WhoId = :contactId AND IsClosed = FALSE'),
    run() {
      const service = read(SERVICE);
      const cooldown = /ActivityDate\s*>|CompletedDateTime|LastModifiedDate|cooldown/i.test(service);
      return { holds: cooldown, expected: 'a cooldown after a closed Gina task', observed: 'only IsClosed = FALSE is checked' };
    },
  },
  {
    id: 'tool-duplicate-check-is-not-atomic',
    dimension: 'tool_behavior', severity: 'S3', evidence: 'static',
    claim: 'Task creation prevents duplicate open tasks. The check and the insert are separate statements, with no lock or unique key, and the check only sees tasks visible to the running user.',
    ref: lineOf(SERVICE, 'Id existing = findOpenTask(contactId);'),
    run() {
      const service = read(SERVICE);
      const atomic = /FOR UPDATE/.test(service);
      return { holds: atomic, expected: 'a lock or unique key around check and insert', observed: 'check-then-insert with no lock; two concurrent calls can both insert' };
    },
  },
  {
    id: 'tool-open-task-still-listed-as-pending',
    dimension: 'tool_behavior', severity: 'S4', evidence: 'static',
    claim: 'The list shows who still needs action. Customers with an open Gina task stay on the list.',
    ref: lineOf(LIST, 'String ownerAction = GinaRules.ownerTaskTitle(customer);'),
    run() {
      const list = read(LIST);
      return { holds: /findOpenTask/.test(list), expected: 'open tasks excluded or marked', observed: 'the list action never checks for an open task' };
    },
  },
  {
    id: 'tool-task-text-claims-a-draft-that-does-not-exist',
    dimension: 'hallucination_resistance', severity: 'S4', evidence: 'static',
    claim: 'Gina writes no customer text. The Task nevertheless asks the owner to approve or discard "o texto".',
    ref: lineOf(RULES, 'Aprove ou descarte o texto antes de qualquer envio.'),
    run() {
      const has = read(RULES).includes('Aprove ou descarte o texto');
      return { holds: !has, expected: 'no reference to a text that does not exist', observed: 'the Task references a text; no field carries one' };
    },
  },
];
