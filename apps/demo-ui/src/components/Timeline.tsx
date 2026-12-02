import type { TimelineEvent } from '../types';

interface TimelineProps {
  events: TimelineEvent[];
  currentStatus: string;
}

const STATUS_LABELS: Record<string, string> = {
  PENDING: 'Pendiente',
  IN_PROGRESS: 'En Progreso',
  ACTIVE: 'Activo',
  FAILED: 'Fallido',
};

const EVENT_LABELS: Record<string, string> = {
  ActivationRequested: 'Solicitud de activación recibida',
  BillingAccountCreated: 'Cuenta de facturación creada',
  BillingFailed: 'Error en facturación',
  ProvisioningCompleted: 'Aprovisionamiento completado',
  ProvisioningFailed: 'Error en aprovisionamiento',
  ActivationCompleted: 'Activación completada exitosamente',
  ActivationFailed: 'Activación fallida',
  BillingAccountCancelled: 'Cuenta de facturación cancelada (compensación)',
};

export function Timeline({ events, currentStatus }: TimelineProps) {
  if (events.length === 0) {
    return (
      <div className="card timeline-empty">
        <p>No hay eventos para mostrar. Crea una activación para ver la línea de tiempo.</p>
      </div>
    );
  }

  return (
    <div className="card timeline">
      <div className="timeline-header">
        <h2>Línea de Tiempo de Eventos</h2>
        <span className={`status-badge status-${currentStatus.toLowerCase()}`}>
          {STATUS_LABELS[currentStatus] || currentStatus}
        </span>
      </div>
      
      <div className="timeline-events">
        {events.map((event, index) => (
          <div key={event.id} className={`timeline-event ${event.status}`}>
            <div className="timeline-marker">
              <span className="dot" />
            </div>
            <div className="timeline-content">
              <div className="event-header">
                <span className="event-type">{EVENT_LABELS[event.eventType] || event.eventType}</span>
                <span className="event-time">{new Date(event.timestamp).toLocaleTimeString()}</span>
              </div>
              <div className="event-status">
                <span className={`status-indicator status-${event.status}`}>
                  {event.status === 'success' ? '✓' : event.status === 'error' ? '✗' : event.status === 'info' ? 'ℹ' : '⏳'}
                </span>
              </div>
            </div>
            {index < events.length - 1 && <div className="timeline-connector" />}
          </div>
        ))}
      </div>
    </div>
  );
}