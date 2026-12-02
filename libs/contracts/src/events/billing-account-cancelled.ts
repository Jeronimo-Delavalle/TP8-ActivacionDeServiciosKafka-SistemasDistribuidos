export interface BillingAccountCancelledPayload {
  billingAccountId: string;
  reason: string;
}

export const BillingAccountCancelled = {
  type: 'BillingAccountCancelled',
  topic: 'billing.events',
} as const;

export type BillingAccountCancelledEvent = {
  eventType: typeof BillingAccountCancelled.type;
  payload: BillingAccountCancelledPayload;
};