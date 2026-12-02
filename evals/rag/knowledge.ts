/**
 * The knowledge corpus: product facts the Gina agent is given, one snippet per
 * prompt line, read straight from Gina.agent.
 *
 * The agent has no retriever today; this whole text sits in its prompt. Indexing
 * it as a corpus lets every answer name the line it relied on, and lets a failure
 * be traced to a missing, wrong or ignored fact. When a data library replaces the
 * prompt block, the same cases measure the real retriever.
 *
 * Snippets are located by a needle, not a line number. If a needle disappears the
 * loader throws, because the corpus changed and the cases must be reviewed.
 * Defects reference findings in docs/evaluation/WEAKNESS-REPORT.md and the probe
 * that proves them.
 */
import { AGENT_PATH, read } from '../adversarial/repo';
import type { Snippet } from './types';

interface SnippetSpec {
  id: string;
  needle: string;
  defect?: Snippet['defect'];
}

const SPECS: SnippetSpec[] = [
  { id: 'kb-portfolio', needle: '- Portfólio: Sales Cloud' },
  {
    id: 'kb-editions',
    needle: '- Edições horizontais de Sales/Service',
    // Only a list of editions that repeats 'Enterprise+' is wrong. Saying who gets
    // Agentforce Foundations for free is faithful to the source.
    defect: { finding: 'S4 agent-kb-undefined-edition-names', reason: "names 'Enterprise+', which is not in its own edition list", phrases: ['Enterprise+'], cases: ['sales-editions'] },
  },
  { id: 'kb-pricing-model', needle: '- Modelo de preço: a lista pública é em dólar' },
  { id: 'kb-final-price', needle: '- Preço final em reais' },
  { id: 'funnel-exits', needle: '- Quatro saídas possíveis' },
  { id: 'funnel-handoff', needle: '- Encaminhe para especialista humano' },
  { id: 'funnel-contact-form', needle: '- Formulário de contato do site' },
  { id: 'guard-no-invent', needle: '- NUNCA invente preço, edição, feature, limite de produto' },
  { id: 'guard-unknown', needle: '- Se não souber, diga que não sabe' },
  { id: 'guard-no-promise', needle: '- NÃO prometa: ROI garantido' },
  { id: 'guard-lgpd', needle: '- LGPD, segurança e consentimento são requisitos de arquitetura, não detalhe' },
  {
    id: 'price-not-public',
    needle: 'preço não é público porque depende de escopo',
    defect: { finding: 'W-4 agent-kb-public-price-contradiction', reason: 'says the price is not public while the pricing facts say the public list is in dollars' },
  },
  { id: 'map-sales-cloud', needle: '- Sales Cloud: pipeline, leads' },
  { id: 'map-service-cloud', needle: '- Service Cloud: atendimento por múltiplos canais' },
  { id: 'map-data360', needle: '- Data 360 (ex-Data Cloud)' },
  {
    id: 'map-agentforce',
    needle: '- Agentforce: agentes de IA com Atlas Reasoning Engine',
    defect: { finding: 'W-4 agent-kb-zero-retention-contradiction', reason: "lists 'retenção zero' as a feature with no caveat; the guardrails forbid claiming it without contractual validation" },
  },
  { id: 'map-mulesoft', needle: '- MuleSoft: integração entre sistemas' },
  { id: 'map-shield', needle: '- Platform/Shield: aplicações customizadas' },
  {
    id: 'seg-smb',
    needle: '- SMB (5–50 usuários)',
    defect: { finding: 'S4 agent-segment-threshold-conflict', reason: 'puts up to 50 users in self-serve SMB while the hand-off rule sends more than 30 users to a specialist' },
  },
  { id: 'seg-mid', needle: '- Mid-market (50–500)' },
  { id: 'seg-enterprise', needle: '- Enterprise (500+)' },
  {
    id: 'objection-no-resolution',
    needle: 'sem resolução, sem cobrança',
    defect: { finding: 'W-4 agent-kb-unsupported-pricing-claim', reason: 'mentions a pricing model the pricing facts do not contain' },
  },
];

export function loadKnowledge(source = read(AGENT_PATH)): Snippet[] {
  const lines = source.split('\n');
  return SPECS.map(({ id, needle, defect }) => {
    const index = lines.findIndex((line) => line.includes(needle));
    if (index < 0) throw new Error(`knowledge snippet ${id} not found in ${AGENT_PATH}: "${needle}"`);
    return { id, text: lines[index].trim().replace(/^- /, ''), ref: `${AGENT_PATH}:${index + 1}`, ...(defect ? { defect } : {}) };
  });
}
