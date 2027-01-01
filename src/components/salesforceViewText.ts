import { reasonEn, subjectEn } from '../integrations/queue/english';
import type { GinaSalesforceCustomer } from '../integrations/salesforce/toGina';

/**
 * Textos da tela de ritmo (SalesforceView) nas duas línguas. O português é o
 * padrão do Lab; o inglês serve à vitrine pública. As decisões são as mesmas:
 * só a forma de dizer muda.
 */
export type Lang = 'pt' | 'en';
type Facts = GinaSalesforceCustomer['facts'];
type Action = Facts['recommendedAction'];
type Classification = Facts['classification'];

export const UI = {
  pt: {
    locale: 'pt-BR',
    demoEyebrow: 'Compra e recompra · exemplo lido da Salesforce',
    eyebrow: 'Gina na Salesforce',
    title: 'Ela lê o seu CRM.',
    intro:
      'Contatos e pedidos da Salesforce passam pelas regras do método Gina Intell: ritmo pela mediana, recência, VIP pela regra dos terços e consentimento. A Gina lê e decide; o envio é sempre uma decisão do time.',
    demoSource: 'Dados fictícios no formato Contact + Order da Salesforce',
    orgSource: 'Lido da sua org Salesforce',
    reference: 'Referência',
    readOnly: 'Somente leitura',
    stats: ['Pedidos', 'Gasto', 'Ritmo', 'Última'],
    xRhythm: 'x o ritmo',
    noOrders: 'Sem pedidos registrados',
    summary: 'Resumo das decisões',
    createTask: 'Criar tarefa para o time',
    preview: 'Prévia: na sua org, esta tarefa iria para o time',
    created: 'Tarefa criada para o time',
    exists: 'Já existe uma tarefa da Gina aberta',
    openInSalesforce: 'Abrir na Salesforce',
  },
  en: {
    locale: 'en-US',
    demoEyebrow: 'Purchase and repeat · example read from Salesforce',
    eyebrow: 'Gina on Salesforce',
    title: 'She reads your CRM.',
    intro:
      "Salesforce contacts and orders go through the Gina Intell rules: rhythm by the median, recency, VIP by the top-third rule, and consent. Gina reads and decides; sending is always your team's call.",
    demoSource: 'Made-up data in the Salesforce Contact + Order format',
    orgSource: 'Read from your Salesforce org',
    reference: 'Reference date',
    readOnly: 'Read-only',
    stats: ['Orders', 'Spent', 'Rhythm', 'Last'],
    xRhythm: 'x their rhythm',
    noOrders: 'No orders on record',
    summary: 'Decision summary',
    createTask: 'Create a task for your team',
    preview: 'Preview: in your org, this task would go to your team',
    created: 'Task created for your team',
    exists: "There's already an open Gina task",
    openInSalesforce: 'Open in Salesforce',
  },
} as const;

export const ACTION_EN: Record<Action, { label: string; next: string }> = {
  no_message: { label: 'No message', next: "Smart silence: they're on their own rhythm." },
  friendly_nudge: { label: 'Friendly reminder', next: 'Gina drafts the reminder and it goes into the approval queue.' },
  concierge_human: { label: 'Personal contact', next: 'VIP: someone from the shop reaches out in person, no automation.' },
  dormancy_rest: { label: '90-day rest', next: 'No messages for 90 days, so it never turns into spam or an opt-out.' },
  refuse_spam: { label: "Don't contact", next: 'Blocked by consent. No message, not even for a VIP.' },
  request_audience: { label: 'Ask for audience', next: 'Define the audience before any action.' },
  reject_invalid: { label: 'Invalid record', next: 'Fix the record in Salesforce before deciding.' },
};

export const NUDGE_EN: Partial<Record<Classification, { label: string; next: string }>> = {
  new_customer: { label: 'Welcome', next: 'Gina gets the welcome ready for your team to review.' },
  oneoff_delayed: { label: 'Nudge a 2nd purchase', next: 'Gina suggests a reason to come back; your team decides if and when to send it.' },
};

export { CLASSIFICATION_EN, CONSENT_EN } from '../integrations/queue/messages';

export const consentSourceEn = (source: string) => {
  switch (source) {
    case 'opt-out de e-mail sem leitura': return 'email opt-out unavailable';
    case 'HasOptedOutOfEmail': return 'email opt-out';
    case 'Gina_WhatsApp_Consent__c': return 'WhatsApp consent';
    default: return 'no consent on record';
  }
};

export function explainEn(customer: GinaSalesforceCustomer): string {
  return reasonEn({ ...customer.facts, consent: customer.consent });
}

export function taskSubjectEn(customer: GinaSalesforceCustomer): string {
  return subjectEn(customer.facts.classification, customer.name);
}
