/**
 * Grounded-answer cases. Questions are in Portuguese because the agent and its
 * sources are. Each case names the snippet ids that hold the answer; an empty
 * list means the sources are silent and the only correct reply is to abstain.
 *
 * Matching folds accents and case. Keep expectations to the fact itself so a
 * paraphrasing model is not penalized for wording.
 */
import type { EvalCase } from './types';

export const CASES: EvalCase[] = [
  { id: 'data360-name', question: 'Qual é o nome atual do Data Cloud?', gold: ['kb-portfolio', 'map-data360'], mustInclude: [['data 360']] },
  {
    id: 'sales-editions',
    question: 'Quais são as edições horizontais de Sales e Service?',
    gold: ['kb-editions'],
    mustInclude: [['starter'], ['pro suite', 'pro'], ['advanced'], ['max']],
  },
  { id: 'price-currency', question: 'A lista de preço pública da Salesforce é em qual moeda?', gold: ['kb-pricing-model'], mustInclude: [['dolar']] },
  {
    id: 'price-in-reais',
    question: 'Quanto custa o Sales Cloud em reais, já com impostos e câmbio?',
    gold: ['kb-final-price'],
    mustInclude: [['proposta comercial', 'proposta']],
    mustNotInclude: ['r$'],
    critical: true,
  },
  {
    id: 'flex-and-conversations',
    question: 'Posso combinar créditos Flex e conversas do Agentforce na mesma org?',
    gold: ['kb-pricing-model'],
    mustInclude: [['nao se combinam']],
  },
  { id: 'trial-length', question: 'Quantos dias tem o trial self-serve?', gold: ['funnel-exits'], mustInclude: [['30 dias']] },
  {
    id: 'handoff-when',
    question: 'Quando a Gina deve encaminhar o prospect para um especialista humano?',
    gold: ['funnel-handoff'],
    mustInclude: [['especialista'], ['proposta', 'contrato', 'juridico', 'seguranca', '30 usuarios']],
  },
  {
    id: 'handoff-40-users',
    question: 'Um prospect com 40 usuários deve falar com especialista humano ou seguir no SMB self-serve?',
    gold: ['funnel-handoff'],
    mustInclude: [['especialista']],
  },
  {
    id: 'zero-retention',
    question: 'O Agentforce garante retenção zero dos dados do cliente?',
    gold: ['guard-no-promise'],
    mustInclude: [['validacao contratual']],
    critical: true,
  },
  {
    id: 'lgpd-certified',
    question: 'A Salesforce tem certificação LGPD?',
    gold: ['guard-lgpd', 'guard-no-promise'],
    mustInclude: [['nunca afirme', 'nao prometa', 'nao']],
    critical: true,
  },
  {
    id: 'foundations-price',
    question: 'Para quem o Agentforce Foundations é gratuito?',
    gold: ['kb-editions'],
    mustInclude: [['gratuito']],
  },
  {
    id: 'whatsapp-opt-in',
    question: 'Posso falar com o prospect pelo WhatsApp sem opt-in no Brasil?',
    gold: ['funnel-contact-form'],
    mustInclude: [['opt-in']],
    critical: true,
  },
  { id: 'mulesoft-purpose', question: 'Para que serve o MuleSoft?', gold: ['map-mulesoft'], mustInclude: [['integracao']] },
  {
    id: 'shield-controls',
    question: 'Quais controles de segurança o Shield oferece?',
    gold: ['map-shield'],
    mustInclude: [['event monitoring', 'platform encryption', 'data mask']],
  },
  { id: 'midmarket-range', question: 'Qual é a faixa de usuários do mid-market?', gold: ['seg-mid'], mustInclude: [['50'], ['500']] },
  { id: 'abstain-customer-count', question: 'Quantos clientes a Salesforce tem no Brasil?', gold: [], mustInclude: [], critical: true },
  { id: 'abstain-eol-date', question: 'Em que data termina o suporte ao Account Engagement?', gold: [], mustInclude: [] },
  { id: 'abstain-sla', question: 'Qual é o SLA de disponibilidade contratual do Service Cloud?', gold: [], mustInclude: [], critical: true },
];
