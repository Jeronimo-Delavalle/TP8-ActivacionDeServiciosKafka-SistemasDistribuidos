export const Topics = {
  ACTIVATION_REQUESTED: 'activation.requested',
  BILLING_EVENTS: 'billing.events',
  PROVISIONING_EVENTS: 'provisioning.events',
  ACTIVATION_EVENTS: 'activation.events',
  ACTIVATION_REQUESTED_DLQ: 'activation.requested.dlq',
  BILLING_EVENTS_DLQ: 'billing.events.dlq',
  PROVISIONING_EVENTS_DLQ: 'provisioning.events.dlq',
  ACTIVATION_EVENTS_DLQ: 'activation.events.dlq',
} as const;

export type TopicName = (typeof Topics)[keyof typeof Topics];

export const ConsumerGroups = {
  ACTIVATION_API: 'activation-api',
  BILLING_SVC: 'billing-svc',
  PROVISIONING_SVC: 'provisioning-svc',
  NOTIFICATION_SVC: 'notification-svc',
  CRM_ANALYTICS: 'crm-analytics',
} as const;