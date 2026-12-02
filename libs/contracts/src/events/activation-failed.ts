import { SimulateFailureMode } from '../enums';

export interface ActivationFailedPayload {
  planId: string;
  channel: string;
  reason: string;
  failedStep: 'billing' | 'provisioning';
  simulateFailure: SimulateFailureMode;
}

export const ActivationFailed = {
  type: 'ActivationFailed',
  topic: 'activation.events',
} as const;

export type ActivationFailedEvent = {
  eventType: typeof ActivationFailed.type;
  payload: ActivationFailedPayload;
};