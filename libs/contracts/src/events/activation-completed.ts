export interface ActivationCompletedPayload {
  planId: string;
  channel: string;
}

export const ActivationCompleted = {
  type: 'ActivationCompleted',
  topic: 'activation.events',
} as const;

export type ActivationCompletedEvent = {
  eventType: typeof ActivationCompleted.type;
  payload: ActivationCompletedPayload;
};