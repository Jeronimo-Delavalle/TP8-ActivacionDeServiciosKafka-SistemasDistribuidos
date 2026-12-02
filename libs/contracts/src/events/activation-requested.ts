import { SimulateFailureMode } from '../enums';

export interface ActivationRequestedPayload {
  planId: string;
  channel: string;
  simulateFailure: SimulateFailureMode;
}

export const ActivationRequested = {
  type: 'ActivationRequested',
  topic: 'activation.requested',
} as const;

export type ActivationRequestedEvent = {
  eventType: typeof ActivationRequested.type;
  payload: ActivationRequestedPayload;
};