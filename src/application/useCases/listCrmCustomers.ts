import { buildGinaCustomers, type GinaSalesforceCustomer } from '../../integrations/salesforce/toGina';
import type { CrmCustomerSource, CrmDemoDataPort, CrmReadPort } from '../ports/crmGateway';

export interface ListCrmCustomersRequest {
  source: CrmCustomerSource;
}

export interface ListCrmCustomersData {
  source: CrmCustomerSource;
  referenceDate: string;
  customers: GinaSalesforceCustomer[];
}

export type UseCaseResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string; error: string };

export interface ListCrmCustomersPorts {
  demoData: CrmDemoDataPort;
  liveReader: CrmReadPort;
}

export async function listCrmCustomers(
  request: ListCrmCustomersRequest,
  ports: ListCrmCustomersPorts,
): Promise<UseCaseResult<ListCrmCustomersData>> {
  if (request.source === 'demo') {
    const snapshot = ports.demoData.getDemoSnapshot();
    return {
      ok: true,
      data: {
        source: 'demo',
        referenceDate: snapshot.referenceDate.toISOString().slice(0, 10),
        customers: buildGinaCustomers(snapshot.contacts, snapshot.orders, snapshot.referenceDate),
      },
    };
  }

  if (!ports.liveReader.isConfigured()) {
    return {
      ok: false,
      status: 503,
      code: 'salesforce_not_configured',
      error:
        'Salesforce não configurada: preencha SALESFORCE_INSTANCE_URL e SALESFORCE_ACCESS_TOKEN em .env.local e reinicie o servidor.',
    };
  }

  try {
    const snapshot = await ports.liveReader.readLiveSnapshot();
    return {
      ok: true,
      data: {
        source: 'org',
        referenceDate: snapshot.referenceDate.toISOString().slice(0, 10),
        customers: buildGinaCustomers(snapshot.contacts, snapshot.orders, snapshot.referenceDate),
      },
    };
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : 'Falha ao ler a Salesforce.';
    return {
      ok: false,
      status: 502,
      code: 'salesforce_error',
      error: message || 'Falha ao ler a Salesforce.',
    };
  }
}
