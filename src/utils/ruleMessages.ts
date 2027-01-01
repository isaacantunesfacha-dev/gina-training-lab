/**
 * Human text for deterministic rule results and import notices.
 * Rules emit a stable code plus parameters; this class renders both languages.
 */

export type MessageLang = 'pt' | 'en';

export type ReasonCode =
  | 'invalid_spending'
  | 'consent_revoked'
  | 'consent_missing'
  | 'incomplete_data'
  | 'invalid_purchase_date'
  | 'future_purchase_date'
  | 'dormant_ignored'
  | 'new_customer'
  | 'oneoff_delayed'
  | 'dormant_ratio'
  | 'vip_delayed'
  | 'in_rhythm'
  | 'delay'
  | 'dormant_overdue';

export type NoticeCode =
  | 'csv_unclosed_quote'
  | 'csv_empty'
  | 'csv_missing_column'
  | 'csv_missing_customer_id'
  | 'csv_invalid_date'
  | 'csv_invalid_amount'
  | 'csv_blank_amount'
  | 'csv_unknown_consent'
  | 'csv_invalid_consent_date'
  | 'csv_invalid_ignored'
  | 'csv_duplicate_row'
  | 'csv_conflicting_consent'
  | 'csv_missing_proof'
  | 'hubspot_invalid_dataset'
  | 'hubspot_deal_no_contact'
  | 'hubspot_deal_missing_contact'
  | 'hubspot_deal_invalid_date'
  | 'hubspot_deal_invalid_amount'
  | 'hubspot_non_won_deals'
  | 'hubspot_skipped_deals';

export interface MessageParams {
  recencyDays?: number;
  medianIntervalDays?: number | null;
  ratio?: number | null;
  frequency?: number;
  ignoredContacts?: number;
  isVip?: boolean;
  date?: string;
  column?: string;
  value?: string;
  customerId?: string;
  resolved?: string;
  dealId?: string;
  contactId?: string;
  count?: number;
  stages?: string;
  amount?: string;
  closedate?: string;
}

type ReasonTable = Record<ReasonCode, (params: MessageParams) => string>;
type NoticeTable = Record<NoticeCode, (params: MessageParams) => string>;

const REASONS: Record<MessageLang, ReasonTable> = {
  pt: {
    invalid_spending: () => 'Valor de gasto histórico inválido (NaN ou negativo).',
    consent_revoked: () =>
      'Consentimento revogado pelo titular (opt-out). Bloqueio absoluto de qualquer comunicação direta, independentemente de ser cliente VIP ou do valor histórico.',
    consent_missing: () =>
      'Ausência de consentimento prévio documentado. Pede confirmação/autorização explícita em canal próprio antes de qualquer contato.',
    incomplete_data: () => 'Sem compras registradas na base para este cliente.',
    invalid_purchase_date: ({ date }) => `Data de compra inválida detectada: "${date}".`,
    future_purchase_date: ({ date }) =>
      `Data futura de compra rejeitada: "${date}" é posterior à data atual de referência.`,
    dormant_ignored: ({ ignoredContacts, isVip }) =>
      `Cliente em dormência (${ignoredContacts} contatos anteriores foram ignorados sem resposta). A regra de descanso de 90 dias tem precedência absoluta${
        isVip ? ', inclusive para clientes VIP' : ''
      }, evitando descadastramento (opt-out) ou denúncia por spam.`,
    new_customer: ({ frequency, recencyDays }) =>
      `Cliente novo (${frequency} pedido${(frequency ?? 0) > 1 ? 's' : ''} em 1 único dia de compra) com recência de ${recencyDays} dias (≤ 30 dias). Recomendada mensagem de boas-vindas / satisfação, sem inferir intervalo mediano.`,
    oneoff_delayed: ({ recencyDays }) =>
      `Cliente de compra única realizada há ${recencyDays} dias (> 30 dias). Recomendado estímulo à segunda compra para estabelecer o primeiro intervalo, sem inventar ritmo.`,
    dormant_ratio: ({ recencyDays, medianIntervalDays, isVip }) =>
      `Cliente em dormência (a recência de ${recencyDays} dias ultrapassou 3.0x do ciclo habitual (${medianIntervalDays} dias)). A regra de descanso de 90 dias tem precedência absoluta${
        isVip ? ', inclusive para clientes VIP' : ''
      }, evitando descadastramento (opt-out) ou denúncia por spam.`,
    vip_delayed: ({ ratio, medianIntervalDays }) =>
      `Cliente VIP (terço superior de pedidos e gasto) com atraso de ${ratio}x em relação ao ritmo mediano (${medianIntervalDays} dias). Regra estrita: exige contato humano personalizado pelo dono/concierge, nunca disparo genérico de robô.`,
    in_rhythm: ({ recencyDays, medianIntervalDays, ratio }) =>
      `Recência de ${recencyDays} dias está dentro do limite de 1.5x do ritmo habitual (${medianIntervalDays} dias, razão ${ratio}x). Cliente em ritmo: NENHUMA mensagem enviada ("Menos ruído. Mais relevância.").`,
    delay: ({ recencyDays, medianIntervalDays, ratio }) =>
      `Recência de ${recencyDays} dias está entre 1.5x e 3.0x do ciclo habitual (${medianIntervalDays} dias, razão ${ratio}x). Janela de atraso: recomendado lembrete amigável baseado no histórico, sem desconto agressivo imediato.`,
    dormant_overdue: ({ recencyDays, medianIntervalDays }) =>
      `Recência de ${recencyDays} dias ultrapassou 3.0x do ciclo habitual (${medianIntervalDays} dias). Cliente dormente: aplicar regra de descanso de 90 dias sem disparos contínuos.`,
  },
  en: {
    invalid_spending: () => 'The purchase date or amount is not valid. Check the record.',
    consent_revoked: () => 'The customer opted out. No contact on any channel.',
    consent_missing: () => 'No documented consent. Ask for permission before any contact.',
    incomplete_data: () => 'No purchases on record for this customer.',
    invalid_purchase_date: () => 'The purchase date or amount is not valid. Check the record.',
    future_purchase_date: () => 'The purchase date or amount is not valid. Check the record.',
    dormant_ignored: () => 'The last three or more contacts went unanswered: 90 days without contact.',
    new_customer: ({ recencyDays }) => `First purchase ${recencyDays} days ago. Send a welcome and ask how it went.`,
    oneoff_delayed: ({ recencyDays }) => `One purchase, ${recencyDays} days ago. Suggest a second one.`,
    dormant_ratio: (params) => `${RuleMessages.timing(params)} More than 3x the usual rhythm: 90 days without contact.`,
    vip_delayed: (params) => `VIP, top third in orders and spend. ${RuleMessages.timing(params)} The owner should get in touch personally.`,
    in_rhythm: (params) => `${RuleMessages.timing(params)} On schedule, so no message.`,
    delay: (params) => `${RuleMessages.timing(params)} Late: a friendly reminder, without a big discount.`,
    dormant_overdue: (params) => `${RuleMessages.timing(params)} More than 3x the usual rhythm: 90 days without contact.`,
  },
};

const NOTICES: Record<MessageLang, NoticeTable> = {
  pt: {
    csv_unclosed_quote: () => 'Aspas não fechadas no fim do arquivo.',
    csv_empty: () => 'Arquivo CSV vazio.',
    csv_missing_column: ({ column }) => `Coluna obrigatória ausente: "${column}".`,
    csv_missing_customer_id: () => 'Linha sem cliente_id/customer_id.',
    csv_invalid_date: ({ date }) => `Data de compra inválida: "${date}". Use AAAA-MM-DD ou DD/MM/AAAA.`,
    csv_invalid_amount: ({ amount }) => `Valor inválido: "${amount}".`,
    csv_blank_amount: () => 'Valor em branco tratado como 0.',
    csv_unknown_consent: ({ value }) => `Consentimento "${value}" não reconhecido; tratado como ausente (fail-closed).`,
    csv_invalid_consent_date: ({ date }) => `Data de prova de consentimento inválida: "${date}".`,
    csv_invalid_ignored: ({ value }) => `contatos_ignorados inválido: "${value}".`,
    csv_duplicate_row: () => 'Linha idêntica duplicada removida.',
    csv_conflicting_consent: ({ customerId, resolved }) =>
      `Consentimentos conflitantes para ${customerId}; prevaleceu o mais restritivo (${resolved}).`,
    csv_missing_proof: ({ customerId }) =>
      `Consentimento sem prova completa (data + texto) para ${customerId}; tratado como ausente (--require-proof).`,
    hubspot_invalid_dataset: () => 'Dataset inválido: esperado { contacts: [], deals: [] }.',
    hubspot_deal_no_contact: ({ dealId }) => `Deal ${dealId} sem contato associado; ignorado.`,
    hubspot_deal_missing_contact: ({ dealId, contactId }) =>
      `Deal ${dealId} aponta para contato ${contactId} inexistente; ignorado.`,
    hubspot_deal_invalid_date: ({ dealId, closedate }) =>
      `Deal ${dealId} com closedate inválido ("${closedate}"); ignorado.`,
    hubspot_deal_invalid_amount: ({ dealId, amount }) =>
      `Deal ${dealId} com amount inválido ("${amount}"); ignorado.`,
    hubspot_non_won_deals: ({ count, stages }) =>
      `${count} deal(s) fora de Closed Won ignorados (estágios configurados: ${stages}).`,
    hubspot_skipped_deals: ({ count }) => `${count} deal(s) ignorados no total.`,
  },
  en: {
    csv_unclosed_quote: () => 'A quote is not closed at the end of the file.',
    csv_empty: () => 'The CSV file is empty.',
    csv_missing_column: ({ column }) => `Required column missing: "${column}".`,
    csv_missing_customer_id: () => 'Row without a customer_id.',
    csv_invalid_date: ({ date }) => `Invalid purchase date: "${date}". Use YYYY-MM-DD or DD/MM/YYYY.`,
    csv_invalid_amount: ({ amount }) => `Invalid amount: "${amount}".`,
    csv_blank_amount: () => 'Blank amount read as 0.',
    csv_unknown_consent: ({ value }) => `Consent value "${value}" not recognized; treated as missing.`,
    csv_invalid_consent_date: ({ date }) => `Invalid consent date: "${date}".`,
    csv_invalid_ignored: ({ value }) => `Invalid ignored_contacts: "${value}".`,
    csv_duplicate_row: () => 'Duplicate row removed.',
    csv_conflicting_consent: ({ customerId, resolved }) =>
      `Conflicting consent for ${customerId}; the stricter value was used (${resolved}).`,
    csv_missing_proof: ({ customerId }) =>
      `Consent for ${customerId} has no date and accepted text; treated as missing.`,
    hubspot_invalid_dataset: () => 'Invalid dataset: expected { contacts: [], deals: [] }.',
    hubspot_deal_no_contact: ({ dealId }) => `Deal ${dealId} has no associated contact; skipped.`,
    hubspot_deal_missing_contact: ({ dealId, contactId }) =>
      `Deal ${dealId} points to missing contact ${contactId}; skipped.`,
    hubspot_deal_invalid_date: ({ dealId, closedate }) =>
      `Deal ${dealId} has an invalid closedate ("${closedate}"); skipped.`,
    hubspot_deal_invalid_amount: ({ dealId, amount }) =>
      `Deal ${dealId} has an invalid amount ("${amount}"); skipped.`,
    hubspot_non_won_deals: ({ count, stages }) =>
      `${count} deal(s) outside Closed Won skipped (configured stages: ${stages}).`,
    hubspot_skipped_deals: ({ count }) => `${count} deal(s) skipped in total.`,
  },
};

const TASKS: Record<MessageLang, Record<string, string>> = {
  pt: {
    vip_delayed: 'contato pessoal com cliente VIP',
    delay: 'aprovar lembrete amigável',
    new_customer: 'aprovar boas-vindas',
    oneoff_delayed: 'aprovar convite para a 2ª compra',
  },
  en: {
    vip_delayed: 'personal contact with VIP',
    delay: 'send a reminder',
    new_customer: 'welcome the new customer',
    oneoff_delayed: 'suggest a second purchase',
  },
};

export class RuleMessages {
  static readonly REASON_CODES = Object.keys(REASONS.pt) as ReasonCode[];
  static readonly NOTICE_CODES = Object.keys(NOTICES.pt) as NoticeCode[];

  static timing({ recencyDays, medianIntervalDays, ratio }: MessageParams): string {
    return `Last purchase ${recencyDays} days ago, against a usual ${medianIntervalDays}-day rhythm (${ratio}x).`;
  }

  static reason(code: ReasonCode, params: MessageParams, lang: MessageLang): string {
    return REASONS[lang][code](params);
  }

  static notice(code: NoticeCode, params: MessageParams, lang: MessageLang): string {
    return NOTICES[lang][code](params);
  }

  static noticeEntry(line: number | null, code: NoticeCode, params: MessageParams = {}) {
    return { line, code, params, message: this.notice(code, params, 'pt') };
  }

  static taskSubject(classification: string, name: string, lang: MessageLang): string {
    const title = TASKS[lang][classification] ?? (lang === 'en' ? 'review' : 'revisar');
    return `Gina: ${title} · ${name}`.slice(0, 255);
  }

  static tables(): { reasons: typeof REASONS; notices: typeof NOTICES } {
    return { reasons: REASONS, notices: NOTICES };
  }
}
