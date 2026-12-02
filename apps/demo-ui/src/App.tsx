import { useState } from 'react';
import { ActivationForm } from './components/ActivationForm';
import { Timeline } from './components/Timeline';
import { useActivationWebSocket } from './hooks/useActivationWebSocket';
import type { ActivationResponse } from './types';
import './App.css';

function App() {
  const [activationId, setActivationId] = useState<string | null>(null);
  const { activation, timeline, connected } = useActivationWebSocket(activationId);

  const handleActivationCreated = (response: ActivationResponse) => {
    setActivationId(response.activationId);
  };

  const currentStatus = activation?.status || 'PENDING';

  return (
    <div className="app">
      <header className="app-header">
        <h1>🚀 POC Activación de Servicios con Kafka</h1>
        <div className="connection-status">
          <span className={connected ? 'connected' : 'disconnected'} />
          {connected ? 'Conectado (WebSocket)' : 'Desconectado'}
        </div>
      </header>

      <main className="app-main">
        <section className="panel">
          <ActivationForm onActivationCreated={handleActivationCreated} />
        </section>

        <section className="panel">
          {activationId ? (
            <Timeline events={timeline} currentStatus={currentStatus} />
          ) : (
            <div className="card timeline-empty">
              <h3>Línea de Tiempo</h3>
              <p>La línea de tiempo aparecerá aquí al crear una activación.</p>
              <p className="help-text">Los eventos se actualizan en tiempo real vía WebSocket.</p>
            </div>
          )}
        </section>
      </main>

      <footer className="app-footer">
        <p>Demo POC - Sistemas Distribuidos 2026 | Kafka + NestJS + React</p>
        <div className="links">
          <a href="http://localhost:8080" target="_blank" rel="noopener noreferrer">Kafka UI</a>
          <a href="http://localhost:8025" target="_blank" rel="noopener noreferrer">MailHog</a>
        </div>
      </footer>
    </div>
  );
}

export default App;