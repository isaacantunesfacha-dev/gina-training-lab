import type { SalesforceContact, SalesforceOrder } from '../../integrations/salesforce/types';
import type { OwnerTask } from '../../integrations/salesforce/ownerTask';

export type CrmCustomerSource = 'demo' | 'org';

export interface CrmSnapshot {
  contacts: SalesforceContact[];
  orders: SalesforceOrder[];
  referenceDate: Date;
}

export interface CrmDemoDataPort {
  getDemoSnapshot(): CrmSnapshot;
}

export interface CrmReadPort {
  isConfigured(): boolean;
  readLiveSnapshot(): Promise<CrmSnapshot>;
}

export interface CrmTaskWriteResult {
  id: string;
  created: boolean;
  url: string;
}

export interface CrmTaskWritePort {
  isValidContactId(contactId: unknown): contactId is string;
  ensureOwnerTask(task: OwnerTask): Promise<CrmTaskWriteResult>;
}
