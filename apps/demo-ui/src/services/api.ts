import type { CreateActivationRequest, ActivationResponse, ActivationDetail } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:3000';

export async function createActivation(request: CreateActivationRequest): Promise<ActivationResponse> {
  const response = await fetch(`${API_BASE}/api/activations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(request),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ message: 'Error desconocido' }));
    throw new Error(error.message || `Error ${response.status}`);
  }

  return response.json();
}

export async function getActivation(activationId: string): Promise<ActivationDetail | null> {
  const response = await fetch(`${API_BASE}/api/activations/${activationId}`);
  
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Error ${response.status}`);
  
  return response.json();
}

export async function getActivationsByCustomer(customerId: string): Promise<ActivationDetail[]> {
  const response = await fetch(`${API_BASE}/api/activations/customer/${customerId}`);
  
  if (!response.ok) throw new Error(`Error ${response.status}`);
  
  return response.json();
}