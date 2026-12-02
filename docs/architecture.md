# Arquitectura técnica (resumen)

La especificación completa está en `README.md` y en el documento de consigna de la cátedra.
Este archivo resume las decisiones implementadas en el repositorio.

## Componentes

- `apps/demo-ui` (5173): React + Vite, formulario de contratación y timeline en vivo por WebSocket.
- `apps/activation-api` (3000): único punto HTTP (`/api/activations`), WebSocket `/activations` y agregador de la saga.
- `apps/billing-service`, `apps/provisioning-service`, `apps/notification-service`,
  `apps/crm-analytics-service`: consumidores/productores Kafka sin API HTTP pública.
- `apps/loyalty-service` (perfil `loyalty`): consumidor nuevo con `fromBeginning: true` (escenario 5).
- `libs/contracts`: envelope de eventos, topics, grupos, enums y DTOs.
- `libs/kafka-toolkit`: dedupe por `eventId`, reintentos 1s/2s/4s, DLQ y outbox.

## Flujo de la saga

1. `POST /api/activations` responde **202** con `activationId` y estado `PENDING`.
2. `activation-api` persiste `IN_PROGRESS` y publica `ActivationRequested` (key `customerId`).
3. `billing-service` y `provisioning-service` procesan en paralelo y publican sus resultados.
4. `activation-api` agrega: con ambos OK → `ACTIVE` + `ActivationCompleted`; con un fallo →
   **fail-fast** a `FAILED` + `ActivationFailed` (la compensación de billing tolera el desorden).
5. `notification-service` envía el mail; `crm-analytics-service` audita los 4 topics.

## Resiliencia

- **Idempotencia:** cada consume escribe el `eventId` en `processed_events` (índice único,
  TTL 7 días). Un `E11000` se interpreta como duplicado y se omite el efecto.
- **Reintentos:** ante fallo técnico se reintenta 3 veces con backoff 1s, 2s y 4s (+ jitter 30%).
- **DLQ:** si persiste el error, el mensaje original se publica en `<topic>.dlq` con headers
  `x-dlq-original-topic`, `x-dlq-error-message`, `x-dlq-error-stack` y `x-dlq-failed-at`.
  Las fallas de negocio (`simulateFailure`) **no** van a DLQ: se publican como eventos de dominio.
- **Offsets:** se confirman después de completar el efecto local y la deduplicación.

## Datos

Database-per-service: `activations_db`, `billing_db`, `provisioning_db`, `notifications_db`,
`analytics_db` y `loyalty_db`. MongoDB corre como replica set de un nodo (`rs0`).
