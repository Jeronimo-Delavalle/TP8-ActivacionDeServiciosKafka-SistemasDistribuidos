import { SimulateFailureMode } from './enums';

export interface CreateActivationDto {
  customerId: string;
  planId: string;
  simulateFailure?: SimulateFailureMode;
}

export interface ActivationResponseDto {
  activationId: string;
  status: string;
  message: string;
}

export interface ActivationDetailDto {
  activationId: string;
  customerId: string;
  planId: string;
  status: string;
  simulateFailure: SimulateFailureMode;
  steps: {
    billing?: { status: string; at: string | Date };
    provisioning?: { status: string; at: string | Date };
  };
  history: Array<{ eventType: string; at: string | Date }>;
  createdAt: string;
  updatedAt: string;
}