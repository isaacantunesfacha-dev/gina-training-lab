import {
  createSalesforceReader,
  createSalesforceTaskWriter,
  ensureOpenGinaTask,
  isContactId,
} from '../integrations/salesforce/client';
import { DEMO_CONTACTS, DEMO_ORDERS, DEMO_TODAY } from '../integrations/salesforce/demoData';
import type {
  CrmDemoDataPort,
  CrmReadPort,
  CrmTaskWritePort,
} from '../application/ports/crmGateway';

export interface SalesforceEnvProvider {
  instanceUrl?: string;
  accessToken?: string;
  apiVersion?: string;
}

export interface SalesforceServerGateway {
  demoData: CrmDemoDataPort;
  liveReader: CrmReadPort;
  taskWriter: CrmTaskWritePort;
}

export function createSalesforceServerGateway(
  getEnv: () => SalesforceEnvProvider = () => ({
    instanceUrl: process.env.SALESFORCE_INSTANCE_URL,
    accessToken: process.env.SALESFORCE_ACCESS_TOKEN,
    apiVersion: process.env.SALESFORCE_API_VERSION || undefined,
  }),
): SalesforceServerGateway {
  const pendingTasks = new Map<string, Promise<string>>();

  const resolveConnection = () => {
    const env = getEnv();
    return {
      instanceUrl: env.instanceUrl || '',
      accessToken: env.accessToken || '',
      apiVersion: env.apiVersion || undefined,
    };
  };

  const isConfigured = () => {
    const env = getEnv();
    return Boolean(env.instanceUrl && env.accessToken);
  };

  return {
    demoData: {
      getDemoSnapshot: () => ({
        contacts: DEMO_CONTACTS,
        orders: DEMO_ORDERS,
        referenceDate: DEMO_TODAY,
      }),
    },
    liveReader: {
      isConfigured,
      readLiveSnapshot: async () => {
        const reader = createSalesforceReader(resolveConnection());
        const referenceDate = new Date();
        const [contacts, orders] = await Promise.all([reader.listContacts(), reader.listOrders()]);
        return { contacts, orders, referenceDate };
      },
    },
    taskWriter: {
      isValidContactId: isContactId,
      ensureOwnerTask: async (task) => {
        const writer = createSalesforceTaskWriter(resolveConnection());
        const result = await ensureOpenGinaTask(writer, task, pendingTasks);
        return { ...result, url: writer.taskUrl(result.id) };
      },
    },
  };
}
