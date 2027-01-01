import type { CrmCalculationResult } from '../../utils/crmMath';

type Classification = CrmCalculationResult['classification'];
export const CLASSIFICATION_LABEL: Record<Classification, string> = {
  in_rhythm: 'Em ritmo',
  delay: 'Atraso',
  dormant: 'Dormente',
  new_customer: 'Cliente novo',
  oneoff_delayed: 'Compra única em atraso',
  vip_delayed: 'VIP em atraso',
  incomplete_data: 'Dados insuficientes',
  governance_violation: 'Bloqueio de consentimento',
  invalid_input: 'Dado inválido',
};
export const CLASSIFICATION_EN: Record<Classification, string> = {
  in_rhythm: 'In rhythm',
  delay: 'Late',
  dormant: 'Dormant',
  new_customer: 'New customer',
  oneoff_delayed: 'One-time buyer, late',
  vip_delayed: 'VIP, late',
  incomplete_data: 'Not enough data',
  governance_violation: 'Consent block',
  invalid_input: 'Invalid record',
};
export const CONSENT_EN = { granted: 'Granted', missing: 'No consent', revoked: 'Opt-out' } as const;

export const labels = {
  en: { classification: CLASSIFICATION_EN, consent: CONSENT_EN, consentTitle: 'Consent', check: 'Check the record', high: 'High', normal: 'Normal' },
  pt: { classification: CLASSIFICATION_LABEL, consent: { granted: 'Autorizado', missing: 'Sem consentimento', revoked: 'Retirado' }, consentTitle: 'Consentimento', check: 'Verifique o cadastro', high: 'Alta', normal: 'Normal' },
};

export const messages = {
  UNCLOSED_QUOTE: () => ({
    pt: `Aspas não fechadas no fim do arquivo.`,
    en: `Unclosed quote at the end of the file.`,
  }),
  EMPTY_FILE: () => ({
    pt: `Arquivo CSV vazio.`,
    en: `The CSV file is empty.`,
  }),
  MISSING_COLUMN: (a: string) => ({
    pt: `Coluna obrigatória ausente: "${a}".`,
    en: `Required column missing: ${a}.`,
  }),
  MISSING_ID: () => ({
    pt: `Linha sem cliente_id/customer_id.`,
    en: `Row missing a customer ID.`,
  }),
  INVALID_DATE: (a: string) => ({
    pt: `Data de compra inválida: "${a}". Use AAAA-MM-DD ou DD/MM/AAAA.`,
    en: `Invalid purchase date: "${a}". Use YYYY-MM-DD or DD/MM/YYYY.`,
  }),
  INVALID_AMOUNT: (a: string) => ({
    pt: `Valor inválido: "${a}".`,
    en: `Invalid amount: "${a}".`,
  }),
  EMPTY_AMOUNT: () => ({
    pt: `Valor em branco tratado como 0.`,
    en: `Blank amount read as 0.`,
  }),
  UNKNOWN_CONSENT: (a: string) => ({
    pt: `Consentimento "${a}" não reconhecido; tratado como ausente.`,
    en: `Consent value "${a}" not recognized. Treated as missing.`,
  }),
  INVALID_PROOF_DATE: (a: string) => ({
    pt: `Data de prova de consentimento inválida: "${a}".`,
    en: `Invalid consent date: "${a}".`,
  }),
  INVALID_IGNORED: (a: string) => ({
    pt: `contatos_ignorados inválido: "${a}".`,
    en: `Invalid number of unanswered contacts: "${a}".`,
  }),
  DUPLICATE: () => ({
    pt: `Linha idêntica duplicada removida.`,
    en: `Duplicate row removed.`,
  }),
  CONSENT_CONFLICT: (a: string, b: string) => ({
    pt: `Consentimentos conflitantes para ${a}; prevaleceu o mais restritivo (${b}).`,
    en: `Conflicting consent for ${a}. The stricter value was used (${b}).`,
  }),
  MISSING_PROOF: (a: string) => ({
    pt: `Consentimento sem prova completa (data + texto) para ${a}; tratado como ausente.`,
    en: `Consent evidence for ${a} is incomplete. Treated as missing.`,
  }),
  INVALID_DATASET: () => ({
    pt: `Dataset inválido: esperado { contacts: [], deals: [] }.`,
    en: `Invalid dataset. Supply contacts and deals.`,
  }),
  UNLINKED_DEAL: (a: string) => ({
    pt: `Deal ${a} sem contato associado; ignorado.`,
    en: `Deal ${a} has no associated contact and was skipped.`,
  }),
  UNKNOWN_CONTACT: (a: string, b: string) => ({
    pt: `Deal ${a} aponta para contato ${b} inexistente; ignorado.`,
    en: `Deal ${a} refers to unknown contact ${b} and was skipped.`,
  }),
  INVALID_CLOSE_DATE: (a: string, b: string) => ({
    pt: `Deal ${a} com closedate inválido ("${b}"); ignorado.`,
    en: `Deal ${a} has an invalid closing date ("${b}") and was skipped.`,
  }),
  INVALID_DEAL_AMOUNT: (a: string, b: string) => ({
    pt: `Deal ${a} com amount inválido ("${b}"); ignorado.`,
    en: `Deal ${a} has an invalid amount ("${b}") and was skipped.`,
  }),
  OTHER_STAGE: (a: string, b: string) => ({
    pt: `${a} deal(s) fora de Closed Won ignorados (estágios configurados: ${b}).`,
    en: `Deals outside the selected stages (${b}) skipped: ${a}.`,
  }),
  SKIPPED_DEALS: (a: string) => ({
    pt: `${a} deal(s) ignorados no total.`,
    en: `Total deals skipped: ${a}.`,
  }),
};

type Code = keyof typeof messages;
export interface Notice { code: Code; params: string[]; message: string }

export function notice<K extends Code>(code: K, ...params: Parameters<typeof messages[K]>): Notice {
  const format: (...args: string[]) => { pt: string; en: string } = messages[code];
  return { code, params, message: format(...params).pt };
}

export function englishNotice(entry: Notice): string {
  const format: (...args: string[]) => { en: string } = messages[entry.code];
  return Object.hasOwn(messages, entry.code) ? format(...entry.params).en : 'Check the imported record.';
}
