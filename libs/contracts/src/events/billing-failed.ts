import { SimulateFailureMode } from '../enums';

export interface BillingFailedPayload {
  planId: string;
  reason: string;
  simulateFailure: SimulateFailureMode;
}

export const BillingFailed = {
  type: 'BillingFailed',
  topic: 'billing.events',
} as const;

export type BillingFailedEvent = {
  eventType: typeof BillingFailed.type;
  payload: BillingFailedPayload;
};