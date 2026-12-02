export interface ProvisioningCompletedPayload {
  provisioningOrderId: string;
  lineId: string;
}

export const ProvisioningCompleted = {
  type: 'ProvisioningCompleted',
  topic: 'provisioning.events',
} as const;

export type ProvisioningCompletedEvent = {
  eventType: typeof ProvisioningCompleted.type;
  payload: ProvisioningCompletedPayload;
};