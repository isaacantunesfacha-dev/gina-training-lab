import { englishNotice } from './messages';
/** English wording for the review queue. The rules write their reasons in Portuguese. */
import type { QueueItem, QueueReport } from './reviewQueue';

type Decision = Pick<QueueItem, 'classification' | 'consent' | 'ignoredContactsCount' | 'recencyDays' | 'medianIntervalDays' | 'ratio'>;

export function reasonEn(item: Decision): string {
  const { recencyDays, medianIntervalDays, ratio } = item;
  const timing = `Last purchase ${recencyDays} days ago, against a usual ${medianIntervalDays}-day rhythm (${ratio}x).`;
  if (item.classification === 'invalid_input') return 'Check the purchase date and amount before deciding.';
  if (item.consent === 'revoked') return 'The customer opted out. No contact on any channel.';
  if (item.consent !== 'granted') return 'No documented consent. Ask for permission before any contact.';
  switch (item.classification) {
    case 'in_rhythm': return `${timing} On schedule, so no message.`;
    case 'delay': return `${timing} Late: a friendly reminder, without a big discount.`;
    case 'vip_delayed': return `VIP, top third in orders and spend. ${timing} The owner should get in touch personally.`;
    case 'dormant':
      return (item.ignoredContactsCount ?? 0) < 3 && ratio !== null && ratio > 3
        ? `${timing} More than 3x the usual rhythm: 90 days without contact.`
        : 'The last three or more contacts went unanswered: 90 days without contact.';
    case 'new_customer': return `First purchase ${recencyDays} days ago. Send a welcome and ask how it went.`;
    case 'oneoff_delayed': return `One purchase, ${recencyDays} days ago. Suggest a second one.`;
    case 'incomplete_data': return 'No purchases on record for this customer.';
    default: return 'The purchase date or amount is not valid. Check the record.';
  }
}

const TASKS: Partial<Record<QueueItem['classification'], string>> = {
  vip_delayed: 'personal contact with a VIP',
  delay: 'review a reminder',
  new_customer: 'review the welcome',
  oneoff_delayed: 'review a second purchase suggestion',
};

export function subjectEn(classification: QueueItem['classification'], name: string): string {
  return `Gina: ${TASKS[classification] ?? 'review'} · ${name}`.slice(0, 255);
}

/** The same report with every reason, task and notice in English. */
export function toEnglish(report: QueueReport): QueueReport {
  const item = (entry: QueueItem): QueueItem => ({
    ...entry,
    reason: reasonEn(entry),
    task: entry.task && { ...entry.task, Subject: subjectEn(entry.classification, entry.name) },
  });
  const notice = (entry: QueueReport['errors'][number]) => ({ ...entry, message: englishNotice(entry) });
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
