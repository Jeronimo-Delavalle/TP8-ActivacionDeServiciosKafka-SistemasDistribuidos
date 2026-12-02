export enum ActivationStatus {
  PENDING = 'PENDING',
  IN_PROGRESS = 'IN_PROGRESS',
  ACTIVE = 'ACTIVE',
  FAILED = 'FAILED',
}

export enum SimulateFailureMode {
  NONE = 'none',
  BILLING = 'billing',
  PROVISIONING = 'provisioning',
}

export enum BillingStatus {
  CREATED = 'CREATED',
  CANCELLED = 'CANCELLED',
  FAILED = 'FAILED',
}

export enum ProvisioningStatus {
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
}

export enum NotificationType {
  WELCOME = 'WELCOME',
  FAILURE = 'FAILURE',
}