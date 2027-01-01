/** English wording for the review queue. The rules write their reasons in Portuguese. */
import type { QueueItem, QueueReport } from './reviewQueue';

function reason(item: QueueItem): string {
  const { recencyDays, medianIntervalDays, ratio } = item;
  const timing = `Last purchase ${recencyDays} days ago, against a usual ${medianIntervalDays}-day rhythm (${ratio}x).`;
  if (item.consent === 'revoked') return 'The customer opted out. No contact on any channel.';
  if (item.consent !== 'granted') return 'No documented consent. Ask for permission before any contact.';
  switch (item.classification) {
    case 'in_rhythm': return `${timing} On schedule, so no message.`;
    case 'delay': return `${timing} Late: a friendly reminder, without a big discount.`;
    case 'vip_delayed': return `VIP, top third in orders and spend. ${timing} The owner should get in touch personally.`;
    case 'dormant':
      return ratio !== null && ratio > 3
        ? `${timing} More than 3x the usual rhythm: 90 days without contact.`
        : 'The last three or more contacts went unanswered: 90 days without contact.';
    case 'new_customer': return `First purchase ${recencyDays} days ago. Send a welcome and ask how it went.`;
    case 'oneoff_delayed': return `One purchase, ${recencyDays} days ago. Suggest a second one.`;
    case 'incomplete_data': return 'No purchases on record for this customer.';
    default: return 'The purchase date or amount is not valid. Check the record.';
  }
}

const TASKS: Record<string, string> = {
  vip_delayed: 'personal contact with VIP',
  delay: 'send a reminder',
  new_customer: 'welcome the new customer',
  oneoff_delayed: 'suggest a second purchase',
};

const NOTICES: [RegExp, string][] = [
  [/^Aspas não fechadas no fim do arquivo\.$/, 'A quote is not closed at the end of the file.'],
  [/^Arquivo CSV vazio\.$/, 'The CSV file is empty.'],
  [/^Coluna obrigatória ausente: (".*")\.$/, 'Required column missing: $1.'],
  [/^Linha sem cliente_id\/customer_id\.$/, 'Row without a customer_id.'],
  [/^Data de compra inválida: (".*")\. Use .*$/s, 'Invalid purchase date: $1. Use YYYY-MM-DD or DD/MM/YYYY.'],
  [/^Valor inválido: (".*")\.$/s, 'Invalid amount: $1.'],
  [/^Valor em branco tratado como 0\.$/, 'Blank amount read as 0.'],
  [/^Consentimento (".*") não reconhecido; .*$/s, 'Consent value $1 not recognized; treated as missing.'],
  [/^Data de prova de consentimento inválida: (".*")\.$/s, 'Invalid consent date: $1.'],
  [/^contatos_ignorados inválido: (".*")\.$/s, 'Invalid ignored_contacts: $1.'],
  [/^Linha idêntica duplicada removida\.$/, 'Duplicate row removed.'],
  [/^Consentimentos conflitantes para (.*); prevaleceu .* \((.*)\)\.$/s, 'Conflicting consent for $1; the stricter value was used ($2).'],
  [/^Consentimento sem prova completa .* para (.*); tratado .*$/s, 'Consent for $1 has no date and accepted text; treated as missing.'],
];

export function englishNotice(message: string): string {
  for (const [pattern, text] of NOTICES) if (pattern.test(message)) return message.replace(pattern, text);
  return message;
}

/** The same report with every reason, task and notice in English. */
export function toEnglish(report: QueueReport): QueueReport {
  const item = (entry: QueueItem): QueueItem => ({
    ...entry,
    reason: reason(entry),
    task: entry.task && { ...entry.task, Subject: `Gina: ${TASKS[entry.classification] ?? 'review'} · ${entry.name}`.slice(0, 255) },
  });
  const notice = <T extends { message: string }>(entry: T): T => ({ ...entry, message: englishNotice(entry.message) });
  const { queue } = report;
  return {
    errors: report.errors.map(notice),
    queue: {
      ...queue,
      actionable: queue.actionable.map(item),
      blocked: queue.blocked.map(item),
      silent: queue.silent.map(item),
      dataIssues: queue.dataIssues.map(item),
      warnings: queue.warnings.map(notice),
    },
  };
}
