import { SimulateFailureMode } from '../enums';

export interface ProvisioningFailedPayload {
  reason: string;
  simulateFailure: SimulateFailureMode;
}

export const ProvisioningFailed = {
  type: 'ProvisioningFailed',
  topic: 'provisioning.events',
} as const;

export type ProvisioningFailedEvent = {
  eventType: typeof ProvisioningFailed.type;
  payload: ProvisioningFailedPayload;
};