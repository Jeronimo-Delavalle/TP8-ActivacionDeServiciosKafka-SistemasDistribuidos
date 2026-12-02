# POC Activación de Servicios con Kafka

Prueba de Concepto (POC) que demuestra la activación de un plan de telecomunicaciones/servicios mediante eventos distribuidos en Apache Kafka, sin llamadas directas HTTP/RPC entre microservicios.

## Arquitectura

```
┌─────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Demo UI   │────▶│  activation-api  │────▶│  Apache Kafka   │
│  (React)    │     │   (NestJS)       │     │   (KRaft)       │
└─────────────┘     └────────┬─────────┘     └────────┬────────┘
                             │                      │
              ┌──────────────┼──────────────┐       │
              ▼              ▼              ▼       ▼
       ┌────────────┐ ┌─────────────┐ ┌──────────┐ ┌────────────┐
       │  billing   │ │provisioning │ │notification│ │ crm-analytics│
       │  service   │ │  service    │ │  service  │ │   service   │
       └────────────┘ └─────────────┘ └──────────┘ └────────────┘
              │              │              │              │
              └──────────────┴──────────────┴──────────────┘
                             │
                      ┌──────▼──────┐
                      │  MongoDB    │
                      │ (ReplicaSet)│
                      └─────────────┘
```

## Componentes

| Servicio | Puerto | Descripción |
|----------|--------|-------------|
| **activation-api** | 3000 | API REST + WebSocket Gateway + Agregador de Saga |
| **billing-service** | - | Facturación y compensación (Saga) |
| **provisioning-service** | - | Aprovisionamiento técnico con latencia simulada |
| **notification-service** | - | Envío de emails vía MailHog |
| **crm-analytics-service** | - | Consumidor pasivo de auditoría/analítica |
| **demo-ui** | 5173 | Frontend React + Timeline en tiempo real |

## Infraestructura

| Componente | Puerto | Descripción |
|------------|--------|-------------|
| **Kafka** | 9092 | Broker en modo KRaft (sin ZooKeeper) |
| **Kafka UI** | 8080 | Interfaz gráfica para monitoreo |
| **MongoDB** | 27017 | Base de datos con Replica Set (transacciones) |
| **MailHog** | 8025 (UI), 1025 (SMTP) | Servidor SMTP simulado |

## Requisitos

- Docker Desktop / Docker Engine + Docker Compose
- Node.js 20+ (para desarrollo local)
- pnpm o npm

## Inicio Rápido

### 1. Clonar y levantar todo con Docker Compose

```bash
# Generar el lockfile que usan los Dockerfiles (npm ci)
npm install

# Levantar toda la infraestructura y servicios (compila las libs y las apps)
docker compose up -d --build

# Ver logs
docker compose logs -f

# Verificar que todo está corriendo
docker compose ps
```

> Los microservicios corren desde `dist/` (no hay bind mounts de código en Docker): si cambiás
> código, volvé a levantar con `docker compose up -d --build`. Para desarrollo con recarga
> automática usá `npm run start:dev` por app, según la sección "Desarrollo Local".

### 2. Acceder a las interfaces

- **Demo UI**: http://localhost:5173
- **Kafka UI**: http://localhost:8080
- **MailHog**: http://localhost:8025
- **API REST**: http://localhost:3000/api

### 3. Probar la activación

1. Abre http://localhost:5173
2. Completa el formulario:
   - **Customer ID**: `C-1234` (o cualquier ID)
   - **Plan**: Selecciona uno
   - **Modo de prueba**: `Sin fallo (Camino feliz)`
3. Haz clic en **Contratar Plan**
4. Observa la **Timeline** en tiempo real

## Escenarios de Demostración

### 1. Camino Feliz
- Modo: `Sin fallo`
- Resultado: `ACTIVE` + Email de bienvenida en MailHog

### 2. Fallo y Compensación (Saga)
- Modo: `Fallo en Aprovisionamiento` o `Fallo en Facturación`
- Resultado: `FAILED` + Compensación automática + Email de error

### 3. Resiliencia - Servicio Caído
```bash
# Detener notificaciones
docker compose stop notification-service

# Crear 3 activaciones desde la UI (ver lag en Kafka UI)

# Reiniciar
docker compose start notification-service
# Los 3 emails se procesan automáticamente
```

### 4. Escalamiento Horizontal
```bash
# Escalar billing a 2 instancias
docker compose up -d --scale billing-service=2

# Ver rebalanceo de particiones en Kafka UI
```

### 5. Nuevo Consumidor sin Interrupción
```bash
# Levantar loyalty-service con auto.offset.reset = earliest (run.fromBeginning)
docker compose --profile loyalty up -d loyalty-service

# Ver el histórico ya procesado (sin tocar los demás servicios)
docker compose exec mongo mongosh loyalty_db --quiet --eval 'db.loyalty_events.countDocuments({})'
```
El servicio usa un grupo nuevo (`loyalty-svc`) y arranca desde el inicio del log. Los eventos
duplicados se descartan con `processed_events`, así que no altera a los otros consumidores.

### 6. DLQ (fallo técnico)
```bash
# Mensaje malformado (sin eventType): 3 reintentos (1s, 2s, 4s) y luego a activation.requested.dlq
docker compose exec -T kafka kafka-console-producer --bootstrap-server localhost:9092 --topic activation.requested
# escribir: {"customerId":"C-1234"}   (y Ctrl+D)
```
En Kafka UI podés ver el mensaje en `activation.requested.dlq` con headers `x-dlq-*`.

## Desarrollo Local

### Instalar dependencias
```bash
npm install
```

### Compilar librerías compartidas
```bash
npm run build --workspace=@activation-poc/contracts
npm run build --workspace=@activation-poc/kafka-toolkit
```

### Ejecutar un servicio en modo desarrollo
```bash
# Terminal 1 - activation-api
cd apps/activation-api && npm run start:dev

# Terminal 2 - billing-service
cd apps/billing-service && npm run start:dev

# Terminal 3 - demo-ui
cd apps/demo-ui && npm run dev
```

## Estructura del Monorepo

```
activation-poc/
├── apps/
│   ├── activation-api/          # REST + WebSocket + Saga Aggregator
│   ├── billing-service/         # Facturación + Compensación
│   ├── provisioning-service/    # Aprovisionamiento
│   ├── notification-service/    # Emails
│   ├── crm-analytics-service/   # Auditoría/Analítica
│   └── demo-ui/                 # Frontend React
├── libs/
│   ├── contracts/               # Tipos TypeScript, Event Envelope, DTOs
│   └── kafka-toolkit/           # Idempotencia, Reintentos, DLQ, Outbox
├── docker-compose.yml           # Orquestación completa
└── README.md
```

## Topics de Kafka

| Topic | Particiones | Eventos |
|-------|-------------|---------|
| `activation.requested` | 3 | `ActivationRequested` |
| `billing.events` | 3 | `BillingAccountCreated`, `BillingFailed`, `BillingAccountCancelled` |
| `provisioning.events` | 3 | `ProvisioningCompleted`, `ProvisioningFailed` |
| `activation.events` | 3 | `ActivationCompleted`, `ActivationFailed` |
| `*.dlq` | 3 | Dead Letter Queue |

**Clave de partición**: `customerId` (garantiza orden por cliente)

## Patrones Implementados

- **Coreografía de Saga**: `activation-api` agrega resultados y decide compensación
- **Idempotencia**: Deduplicación por `eventId` en `processed_events` (TTL 7 días)
- **Reintentos con Backoff Exponencial**: 3 intentos (1s, 2s, 4s)
- **Dead Letter Queue**: Mensajes fallidos tras 3 reintentos
- **Transactional Outbox**: (Fase 4) Publicación atómica en Kafka
- **Correlación Distribuida**: `correlationId` = `activationId` en todos los eventos

## Variables de Entorno

```bash
# Comunes
KAFKA_BROKERS=kafka:9092
MONGO_URI=mongodb://mongo:27017/?replicaSet=rs0

# Por servicio
KAFKA_CLIENT_ID=<nombre-servicio>
KAFKA_GROUP_ID=<consumer-group>

# Notification service
MAILHOG_SMTP_HOST=mailhog
MAILHOG_SMTP_PORT=1025
```

## Detener y Limpiar

```bash
# Detener contenedores
docker compose down

# Detener y eliminar volúmenes (datos persistidos)
docker compose down -v
```

## Licencia

POC educativo - UTN FRCU - Sistemas Distribuidos 2026