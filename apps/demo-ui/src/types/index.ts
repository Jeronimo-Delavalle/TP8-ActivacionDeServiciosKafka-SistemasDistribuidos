export interface CreateActivationRequest {
  customerId: string;
  planId: string;
  simulateFailure?: 'none' | 'billing' | 'provisioning';
}

export interface ActivationResponse {
  activationId: string;
  status: string;
  message: string;
}

export interface ActivationDetail {
  activationId: string;
  customerId: string;
  planId: string;
  status: string;
  simulateFailure: 'none' | 'billing' | 'provisioning';
  steps: {
    billing?: { status: string; at: string };
    provisioning?: { status: string; at: string };
  };
  history: Array<{ eventType: string; at: string }>;
  createdAt: string;
  updatedAt: string;
}

export interface TimelineEvent {
  id: string;
  eventType: string;
  timestamp: string;
  status: 'pending' | 'success' | 'error' | 'info';
  details?: string;
}

export interface SimulateFailureOption {
  value: 'none' | 'billing' | 'provisioning';
  label: string;
  description: string;
}