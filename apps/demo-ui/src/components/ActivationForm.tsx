import { useState, FormEvent } from 'react';
import { createActivation } from '../services/api';
import type { CreateActivationRequest, ActivationResponse } from '../types';

interface ActivationFormProps {
  onActivationCreated: (response: ActivationResponse) => void;
}

const PLANS = [
  { id: 'PLAN_DIGITAL', name: 'Plan Digital - 50GB + Llamadas ilimitadas', price: '$29.99/mes' },
  { id: 'PLAN_PREMIUM', name: 'Plan Premium - 100GB + 5G + Roaming', price: '$49.99/mes' },
  { id: 'PLAN_FAMILY', name: 'Plan Familiar - 200GB compartidos (4 líneas)', price: '$79.99/mes' },
];

const FAILURE_OPTIONS = [
  { value: 'none', label: 'Sin fallo (Camino feliz)', description: 'Ambos servicios completan exitosamente' },
  { value: 'billing', label: 'Fallo en Facturación', description: 'Simula error en billing-service' },
  { value: 'provisioning', label: 'Fallo en Aprovisionamiento', description: 'Simula error en provisioning-service' },
];

export function ActivationForm({ onActivationCreated }: ActivationFormProps) {
  const [customerId, setCustomerId] = useState('C-1234');
  const [planId, setPlanId] = useState(PLANS[0].id);
  const [simulateFailure, setSimulateFailure] = useState<'none' | 'billing' | 'provisioning'>('none');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const request: CreateActivationRequest = {
        customerId: customerId.trim(),
        planId,
        simulateFailure,
      };

      const response = await createActivation(request);
      onActivationCreated(response);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al crear la activación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card">
      <h2>Contratar Plan</h2>
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label htmlFor="customerId">Customer ID</label>
          <input
            id="customerId"
            type="text"
            value={customerId}
            onChange={(e) => setCustomerId(e.target.value)}
            placeholder="C-1234"
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="planId">Plan</label>
          <select
            id="planId"
            value={planId}
            onChange={(e) => setPlanId(e.target.value)}
          >
            {PLANS.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} - {plan.price}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="simulateFailure">Modo de prueba</label>
          <select
            id="simulateFailure"
            value={simulateFailure}
            onChange={(e) => setSimulateFailure(e.target.value as any)}
          >
            {FAILURE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <p className="help-text">{FAILURE_OPTIONS.find((o) => o.value === simulateFailure)?.description}</p>
        </div>

        {error && <div className="error-message">{error}</div>}

        <button type="submit" disabled={loading} className="btn-primary">
          {loading ? 'Creando...' : 'Contratar Plan'}
        </button>
      </form>
    </div>
  );
}