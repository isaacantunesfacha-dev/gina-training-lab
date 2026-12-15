import { buildOwnerTask } from '../integrations/salesforce/ownerTask';
import { buildGinaCustomers } from '../integrations/salesforce/toGina';
import { DEMO_CONTACTS, DEMO_ORDERS, DEMO_TODAY } from '../integrations/salesforce/demoData';
import type { CrmCustomerSource } from '../application/ports/crmGateway';
import type {
  ClientResult,
  CreateTaskResponseDto,
  CustomersResponseDto,
  SalesforceClientPort,
} from '../application/ports/clientGateway';
import { taskSubjectEn, type Lang } from '../components/salesforceViewText';

export function createDemoSalesforceClient(lang: Lang = 'pt'): SalesforceClientPort {
  const buildSnapshot = (): CustomersResponseDto => ({
    source: 'demo',
    referenceDate: DEMO_TODAY.toISOString().slice(0, 10),
    customers: buildGinaCustomers(DEMO_CONTACTS, DEMO_ORDERS, DEMO_TODAY),
  });

  return {
    async loadCustomers(): Promise<ClientResult<CustomersResponseDto>> {
      return { ok: true, data: buildSnapshot() };
    },
    async createTask(_source: CrmCustomerSource, contactId: string): Promise<ClientResult<CreateTaskResponseDto>> {
      const customer = buildSnapshot().customers.find((c) => c.contactId === contactId);
      const task = customer && buildOwnerTask(customer, DEMO_TODAY);
      const subject = task && customer && (lang === 'en' ? taskSubjectEn(customer) : task.Subject);
      return {
        ok: true,
        data: {
          simulated: true,
          subject: subject || undefined,
        },
      };
    },
  };
}

export function createHttpSalesforceClient(fetchImpl: typeof fetch = fetch): SalesforceClientPort {
  return {
    async loadCustomers(source: CrmCustomerSource): Promise<ClientResult<CustomersResponseDto>> {
      try {
        const res = await fetchImpl(`/api/salesforce/customers?source=${source}`);
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: { code: body.code, message: body.error || `Erro do servidor (${res.status})` },
          };
        }
        return { ok: true, data: body as CustomersResponseDto };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Falha ao consultar o servidor.';
        return { ok: false, error: { message: message || 'Falha ao consultar o servidor.' } };
      }
    },

    async createTask(source: CrmCustomerSource, contactId: string): Promise<ClientResult<CreateTaskResponseDto>> {
      try {
        const res = await fetchImpl('/api/salesforce/tasks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ source, contactId }),
        });
        const body = await res.json().catch(() => ({}));
        if (!res.ok) {
          return {
            ok: false,
            error: { code: body.code, message: body.error || `Erro do servidor (${res.status})` },
          };
        }
        return {
          ok: true,
          data: {
            simulated: body.simulated,
            created: body.created,
            url: body.url,
            subject: body.task?.Subject,
          },
        };
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : 'Falha ao criar a tarefa.';
        return { ok: false, error: { message: message || 'Falha ao criar a tarefa.' } };
      }
    },
  };
}
