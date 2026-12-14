import type { GinaSalesforceCustomer } from '../../integrations/salesforce/toGina';
import type { GinaStructuredResponse, RubricEvaluation, Scenario, TrainingSession } from '../../types/crm';
import type { CrmCustomerSource } from './crmGateway';

export interface CustomersResponseDto {
  source: CrmCustomerSource;
  referenceDate: string;
  customers: GinaSalesforceCustomer[];
}

export interface CreateTaskResponseDto {
  simulated?: boolean;
  created?: boolean;
  url?: string;
  subject?: string;
}

export interface ClientErrorResult {
  code?: string;
  message: string;
}

export type ClientResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ClientErrorResult };

export interface SalesforceClientPort {
  loadCustomers(source: CrmCustomerSource): Promise<ClientResult<CustomersResponseDto>>;
  createTask(source: CrmCustomerSource, contactId: string): Promise<ClientResult<CreateTaskResponseDto>>;
}

export interface TrainingClientPort {
  generateGinaResponse(scenario: Scenario, signal?: AbortSignal): Promise<ClientResult<GinaStructuredResponse>>;
  evaluatePractice(
    scenario: Scenario,
    userSubmission: string,
    signal?: AbortSignal,
  ): Promise<ClientResult<RubricEvaluation>>;
}

export interface TrainingHistoryRepository {
  loadAll(): TrainingSession[];
  update(session: TrainingSession): void;
  clear(): void;
}
