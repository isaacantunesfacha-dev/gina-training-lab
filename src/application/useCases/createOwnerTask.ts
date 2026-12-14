import { buildOwnerTask, type OwnerTask } from '../../integrations/salesforce/ownerTask';
import { buildGinaCustomers } from '../../integrations/salesforce/toGina';
import type { CrmCustomerSource, CrmDemoDataPort, CrmReadPort, CrmTaskWritePort } from '../ports/crmGateway';
import type { UseCaseResult } from './listCrmCustomers';

export interface CreateOwnerTaskRequest {
  source: CrmCustomerSource;
  contactId: unknown;
}

export interface CreateOwnerTaskData {
  simulated?: boolean;
  id?: string;
  created?: boolean;
  url?: string;
  task: OwnerTask;
}

export interface CreateOwnerTaskPorts {
  demoData: CrmDemoDataPort;
  liveReader: CrmReadPort;
  taskWriter: CrmTaskWritePort;
}

const NO_TASK_ERROR = {
  ok: false as const,
  status: 409,
  code: 'no_task_needed',
  error: 'Esta decisão não pede ação do dono: nenhuma tarefa criada.',
};

export async function createOwnerTask(
  request: CreateOwnerTaskRequest,
  ports: CreateOwnerTaskPorts,
): Promise<UseCaseResult<CreateOwnerTaskData>> {
  if (request.source === 'demo') {
    const snapshot = ports.demoData.getDemoSnapshot();
    const customer = buildGinaCustomers(snapshot.contacts, snapshot.orders, snapshot.referenceDate).find(
      (c) => c.contactId === request.contactId,
    );
    if (!customer) {
      return { ok: false, status: 404, code: 'contact_not_found', error: 'Contato não encontrado.' };
    }
    const task = buildOwnerTask(customer, snapshot.referenceDate);
    if (!task) return NO_TASK_ERROR;
    return { ok: true, data: { simulated: true, task } };
  }

  if (!ports.liveReader.isConfigured()) {
    return { ok: false, status: 503, code: 'salesforce_not_configured', error: 'Salesforce não configurada.' };
  }
  if (!ports.taskWriter.isValidContactId(request.contactId)) {
    return { ok: false, status: 400, code: 'invalid_contact', error: 'Id de contato inválido.' };
  }

  try {
    const snapshot = await ports.liveReader.readLiveSnapshot();
    const customer = buildGinaCustomers(snapshot.contacts, snapshot.orders, snapshot.referenceDate).find(
      (c) => c.contactId === request.contactId,
    );
    if (!customer) {
      return { ok: false, status: 404, code: 'contact_not_found', error: 'Contato não encontrado na org.' };
    }
    const task = buildOwnerTask(customer, snapshot.referenceDate);
    if (!task) return NO_TASK_ERROR;

    const result = await ports.taskWriter.ensureOwnerTask(task);
    return { ok: true, data: { ...result, task } };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha ao criar a tarefa.';
    return { ok: false, status: 502, code: 'salesforce_error', error: message || 'Falha ao criar a tarefa.' };
  }
}
