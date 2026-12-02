export interface BillingAccountCreatedPayload {
  billingAccountId: string;
  planId: string;
}

export const BillingAccountCreated = {
  type: 'BillingAccountCreated',
  topic: 'billing.events',
} as const;

export type BillingAccountCreatedEvent = {
  eventType: typeof BillingAccountCreated.type;
  payload: BillingAccountCreatedPayload;
};