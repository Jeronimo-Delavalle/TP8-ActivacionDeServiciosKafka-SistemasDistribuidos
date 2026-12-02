# Guión de demostración (15 minutos)

Pantalla dividida: **Demo UI** `http://localhost:5173` a la izquierda y **Kafka UI**
`http://localhost:8080` a la derecha. MailHog: `http://localhost:8025`.

```bash
npm install
docker compose up -d --build
docker compose logs -f activation-api billing-service
```

| # | Escenario | Acción | Resultado visible |
|:-:|---|---|---|
| 1 | Camino feliz | Contratar con `simulateFailure = none` | Timeline termina en `ACTIVE`; mail de bienvenida; 4 eventos en los topics. |
| 2 | Fallo y compensación | Contratar con `simulateFailure = provisioning` | `ProvisioningFailed` → `ActivationFailed` (fail-fast); cuenta en `CANCELLED`; mail de error. |
| 3 | Servicio caído | `docker compose stop notification-service`, crear 3 activaciones, `docker compose start notification-service` | Lag de 3 en `notification-svc`; al volver se envían los 3 mails. |
| 4 | Escalado | `docker compose up -d --scale billing-service=2` | Rebalanceo de las 3 particiones entre dos instancias. |
| 5 | Nuevo consumidor | `docker compose --profile loyalty up -d loyalty-service` | Procesa el histórico desde el inicio; `db.loyalty_events.countDocuments({})` > 0. |
| 6 | DLQ | Enviar mensaje malformado a `activation.requested` | 3 reintentos y mensaje en `activation.requested.dlq` con headers `x-dlq-*`. |

## Verificación rápida de idempotencia

```bash
docker compose exec mongo mongosh activations_db --quiet --eval 'db.processed_events.countDocuments({})'
docker compose exec mongo mongosh billing_db --quiet --eval 'db.processed_events.countDocuments({})'
docker compose exec mongo mongosh analytics_db --quiet --eval 'db.event_log.countDocuments({})'
```

Reenviar un `eventId` ya consumido no duplica cuentas ni emails.

## Limpieza

```bash
docker compose --profile loyalty down -v
```
