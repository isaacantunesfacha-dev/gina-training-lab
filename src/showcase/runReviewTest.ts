import { DEMO_CONTACTS, DEMO_ORDERS, DEMO_TODAY } from '../integrations/salesforce/demoData';
import { ensureOpenGinaTask } from '../integrations/salesforce/client';
import { buildOwnerTask, type OwnerTask } from '../integrations/salesforce/ownerTask';
import { buildGinaCustomers } from '../integrations/salesforce/toGina';

function reviewQueue() {
  const tasks: OwnerTask[] = [];
  return {
    tasks,
    async findOpenGinaTask(contactId: string) {
      const index = tasks.findIndex(task => task.WhoId === contactId);
      return index < 0 ? null : String(index + 1);
    },
    async createTask(task: OwnerTask) {
      return String(tasks.push(task));
    },
  };
}

export async function runReviewTest(scenario: 'repeat' | 'revoked' | 'ignored') {
  const contacts = DEMO_CONTACTS.map((contact) => contact.Name !== 'Marina Souza' ? contact : {
    ...contact,
    ...(scenario === 'revoked' ? { HasOptedOutOfEmail: true } : {}),
    ...(scenario === 'ignored' ? { Gina_Ignored_Contacts__c: 3 } : {}),
  });
  const marina = buildGinaCustomers(contacts, DEMO_ORDERS, DEMO_TODAY).find((customer) => customer.name === 'Marina Souza');
  if (!marina) throw new Error('Marina Souza não encontrada na demo.');

  const task = buildOwnerTask(marina, DEMO_TODAY);
  const requests = scenario === 'repeat' ? 2 : 1;
  let previousTasks: number | null = null;
  if (task && scenario === 'repeat') {
    // Reproduce the earlier check-then-create sequence on an independent empty queue.
    const previous = reviewQueue();
    await Promise.all(Array.from({ length: requests }, async () => {
      const existing = await previous.findOpenGinaTask(task.WhoId);
      return existing ?? previous.createTask(task);
    }));
    previousTasks = previous.tasks.length;
  }

  const queue = reviewQueue();
  const pending = new Map<string, Promise<string>>();
  const current = task
    ? await Promise.all(Array.from({ length: requests }, () => ensureOpenGinaTask(queue, task, pending)))
    : [];
  const tasks = queue.tasks.length;
  const decision = marina.facts.recommendedAction;
  const expectedDecision = { repeat: 'friendly_nudge', revoked: 'refuse_spam', ignored: 'dormancy_rest' }[scenario];
  const passed = decision === expectedDecision && (scenario === 'repeat'
    ? previousTasks === 2 && tasks === 1 && current.filter(result => result.created).length === 1
    : tasks === 0 && task === null);
  return { tasks, previousTasks, requests, decision, passed };
}
