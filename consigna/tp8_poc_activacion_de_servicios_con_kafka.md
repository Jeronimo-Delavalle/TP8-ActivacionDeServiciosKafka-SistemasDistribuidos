# POC Activación de Servicios con Kafka
## Documento de Arquitectura · Kafka, NestJS y React

**Institución:** Universidad Tecnológica Nacional – Facultad Regional Concepción del Uruguay (UTN FRCU)  
**Cátedra:** Ingeniería en Sistemas de Información – Sistemas Distribuidos – 2026  
**Documento:** Especificación Técnica y Arquitectura de la Prueba de Concepto (POC)

---

## 01 Resumen

La POC demuestra que la activación de un plan de telecomunicaciones/servicios puede resolverse publicando un **único evento en Apache Kafka**, sin que ningún microservicio llame directamente a otro mediante HTTP o RPC.

Un cliente contrata un plan desde una interfaz de usuario desarrollada en React; dicha acción dispara de forma asíncrona la facturación, el aprovisionamiento técnico, las notificaciones al usuario y el registro analítico en CRM, todos coordinados exclusivamente mediante eventos distribuidos.

---

## 02 Alcance

La POC se ejecuta de manera 100% local utilizando Docker Compose y simula todos los sistemas y proveedores externos; no requiere integración con pasarelas de pago ni sistemas reales.

### Incluido
- **UI de demo:** Formulario web de contratación interactivo y panel con timeline de eventos en tiempo real vía WebSocket.
- **Cinco microservicios en NestJS:** `activation-api`, `billing-service`, `provisioning-service`, `notification-service` y `crm-analytics-service`.
- **Infraestructura de datos y mensajería:** Apache Kafka de un solo broker en modo KRaft (sin ZooKeeper), consola Kafka UI y MongoDB (con réplica set de un nodo para soportar transacciones).
- **Mecanismos de resiliencia distribuida:** Inyección de fallos forzados desde la interfaz de usuario, compensación de transacciones (patrón Saga coreografiada), idempotencia en el consumo, reintentos con backoff exponencial y Dead Letter Queue (DLQ / Cola de mensajes muertos).
- **Guión de demostración:** Protocolo guiado paso a paso con cinco escenarios operativos.

### Fuera de alcance
- Integración con BSS (Business Support Systems), pasarelas de checkout o aprovisionadores de telecomunicaciones reales.
- Sistemas de autenticación y autorización de usuarios (OAuth2, JWT, RBAC).
- Alta disponibilidad productiva: clúster de múltiples brokers Kafka, particiones replicadas y despliegue multi-zona en la nube.
- Pruebas de carga masiva, benchmarking y métricas de saturación de throughput.
- Confluent Schema Registry y trazas distribuidas completas con OpenTelemetry (reservados como fase opcional / piloto).

---

## 03 Stack Tecnológico

El stack tecnológico está diseñado para levantar todo el ecosistema con un único comando (`docker compose up`) y brindar máxima visibilidad sobre el comportamiento interno de Kafka durante las pruebas.

| Componente | Tecnología Seleccionada | Justificación Técnica |
| :--- | :--- | :--- |
| **Mensajería** | Apache Kafka (modo KRaft, 1 broker) | Opera sin ZooKeeper; un broker es suficiente para demostrar particionamiento, asignación de offsets y consumer groups. |
| **Servicios Backend** | NestJS + `@nestjs/microservices` (transporte Kafka) | Los decoradores `@EventPattern` y el cliente `ClientKafka` reducen el boilerplate; arquitectura modular, inyección de dependencias y contratos tipados en TypeScript. |
| **Frontend** | React + Vite + `socket.io-client` | Arranque ultrarrápido y soporte bidireccional vía WebSocket para renderizar la timeline de eventos en tiempo real. |
| **Persistencia** | MongoDB | Modelo de documentos flexible para representar el estado de la activación; soporte de transacciones ACID multi-documento para el patrón Outbox e idempotencia. |
| **Observabilidad** | Kafka UI (`kafbat/kafka-ui`) | Interfaz gráfica para auditar topics, examinar payloads, revisar particiones y monitorear el lag de consumidores en vivo. |
| **Email simulado** | MailHog | Servidor SMTP simulado con interfaz web para auditar visualmente los correos transaccionales emitidos por el sistema. |
| **Entorno y Orquestación** | Docker Compose | Despliegue reproducible y parametrizado con un solo comando en entorno local. |
| **Estructura de Código** | Monorepo (Nest CLI workspaces o pnpm workspaces) | Permite compartir interfaces, esquemas DTO y bibliotecas de resiliencia sin publicar paquetes en registros externos. |

> **Alternativa evaluada:** Redpanda con Redpanda Console es más liviano y compatible con la API de Kafka a nivel binario. Sin embargo, se descartó porque la POC busca demostrar las características y el comportamiento de Apache Kafka estándar tal como se despliega en producción.

---

## 04 Arquitectura del Sistema

El servicio `activation-api` constituye el **único punto de entrada HTTP** del sistema; todos los demás servicios reaccionan exclusivamente a eventos distribuidos a través del broker de Kafka.

### Diagrama General de Arquitectura

```mermaid
flowchart TD
    UI[Demo UI - React + Vite] -->|POST /activations| API[activation-api - NestJS]
    API -->|WebSocket updates| UI
    API <-->|Lee y escribe| MONGODB[(MongoDB - Activaciones, Outbox, Idempotencia)]

    API -->|Publica: ActivationRequested| K_REQ[Topic: activation.requested]

    K_REQ -->|Consumer Group: billing-svc| BILLING[billing-service]
    K_REQ -->|Consumer Group: provisioning-svc| PROV[provisioning-service]
    K_REQ -->|Consumer Group: crm-analytics| CRM[crm-analytics-service]

    BILLING -->|Publica: BillingAccountCreated / BillingFailed| K_BILL[Topic: billing.events]
    PROV -->|Publica: ProvisioningCompleted / ProvisioningFailed| K_PROV[Topic: provisioning.events]

    K_BILL -->|Consumer Group: activation-api| API
    K_PROV -->|Consumer Group: activation-api| API
    K_BILL -->|Consumer Group: crm-analytics| CRM
    K_PROV -->|Consumer Group: crm-analytics| CRM

    API -->|Publica: ActivationCompleted / ActivationFailed| K_ACT[Topic: activation.events]

    K_ACT -->|Consumer Group: notification-svc| NOTIF[notification-service]
    K_ACT -->|Consumer Group: billing-svc - Compensación| BILLING
    K_ACT -->|Consumer Group: crm-analytics| CRM

    NOTIF -->|SMTP| MAILHOG[MailHog - Email simulado]
```

### Características de la Arquitectura
- **Dimensión:** 7 componentes de software, 4 topics principales de negocio (más topics de DLQ).
- **Paralelismo:** `billing-service` y `provisioning-service` consumen concurrentemente el evento `ActivationRequested` y publican sus resultados independientes.
- **Agregación de la Saga:** `activation-api` agrega las respuestas de ambos servicios y determina de forma determinista si la activación culmina con éxito (`ActivationCompleted`) o requiere compensación (`ActivationFailed`).

### Detalle de Componentes
1. **Demo UI (React + Vite):** Presenta el formulario "Contratar plan" con selección de `customerId`, `planId` y modo de inyección de fallo (`none`, `billing`, `provisioning`). Muestra la línea de tiempo (timeline) de eventos en tiempo real recibidos por WebSocket.
2. **activation-api (NestJS):**
   - Expone endpoints REST `POST /activations` y `GET /activations/:id`.
   - Persiste la activación inicial con estado `PENDING` y emite `ActivationRequested`.
   - Actúa como agregador del estado de la saga: escucha `billing.events` y `provisioning.events`.
   - Determina el resultado global y publica `ActivationCompleted` o `ActivationFailed`.
   - Emite actualizaciones de estado a la interfaz web mediante un `@WebSocketGateway`.
3. **billing-service (NestJS):**
   - Consume `ActivationRequested` y crea la cuenta de facturación simulada en su propia base de datos.
   - Consume `ActivationFailed` proveniente de `activation.events` para ejecutar la **acción compensatoria** (marcar la cuenta como anulada/cancelada).
4. **provisioning-service (NestJS):**
   - Consume `ActivationRequested` y simula la activación de la línea o servicio aplicando una latencia controlada de 1 a 3 segundos.
   - Puede inyectar un fallo simulado a pedido según el atributo `simulateFailure`.
5. **notification-service (NestJS):**
   - Consume `activation.events` (`ActivationCompleted` o `ActivationFailed`).
   - Envía el correo correspondiente (bienvenida o aviso de falla) hacia el servidor simulado MailHog.
6. **crm-analytics-service (NestJS):**
   - Consume de forma pasiva todos los topics de negocio (`activation.requested`, `billing.events`, `provisioning.events`, `activation.events`) sin publicar eventos secundarios.
   - Demuestra la capacidad de desacople de Kafka al sumar un consumidor auditor sin modificar los servicios existentes.
7. **MongoDB:**
   - Bases de datos lógicamente independientes por microservicio (Database per Service): `activations_db`, `billing_db`, `provisioning_db`, `notifications_db`, `analytics_db`.
   - Tablas compartidas conceptualmente en cada microservicio: colección `outbox` y colección `processed_events`.
8. **Kafka UI:**
   - Panel de control web para auditar mensajes, headers, particiones, offsets y lag de los grupos de consumidores durante la demo.

---

## 05 Requerimientos del Sistema

### Requerimientos Funcionales (RF)

| ID | Requerimiento | Descripción Detallada |
| :--- | :--- | :--- |
| **RF-01** | Creación desde UI | La UI permite iniciar una solicitud de activación indicando `customerId`, `planId` y un modo de fallo opcional (`none`, `billing`, `provisioning`). |
| **RF-02** | Respuesta Asíncrona Inmediata | El endpoint `POST /activations` responde inmediatamente con código HTTP `202 Accepted`, retornando el `activationId` y el estado inicial `PENDING`, sin bloquearse esperando a los servicios secundarios. |
| **RF-03** | Publicación de Solicitud | `activation-api` publica el evento `ActivationRequested` al topic `activation.requested` por cada activación creada. |
| **RF-04** | Procesamiento Paralelo | `billing-service` y `provisioning-service` procesan el evento `ActivationRequested` de manera concurrente e independiente, publicando sus respectivos resultados (éxito o fallo). |
| **RF-05** | Resolución Exitosa | Si tanto billing como provisioning reportan éxito (`OK`), la activación en `activation-api` transiciona a estado `ACTIVE` y se publica el evento `ActivationCompleted`. |
| **RF-06** | Compensación ante Fallas | Si cualquiera de los dos servicios reporta fallo, la activación pasa a estado `FAILED`, se publica `ActivationFailed` y `billing-service` anula la cuenta previamente creada si existiera. |
| **RF-07** | Envío de Notificaciones | `notification-service` despacha un email vía SMTP a MailHog al recibir `ActivationCompleted` (bienvenida) o `ActivationFailed` (notificación de error). |
| **RF-08** | Visualización en Tiempo Real | La UI refleja de inmediato cada cambio de estado y evento asociado a la activación en una línea de tiempo reactiva conectada por WebSocket. |
| **RF-09** | Consulta de Estado e Historial | El endpoint `GET /activations/:id` devuelve el documento completo con el estado actual y el historial cronológico de eventos procesados. |
| **RF-10** | Consumo y Reprocesamiento Analítico | `crm-analytics-service` almacena todos los eventos en un registro unificado y permite re-ejecutar el procesamiento desde el inicio del log (`auto.offset.reset = earliest`). |

### Requerimientos No Funcionales (RNF)

| ID | Requerimiento | Criterio de Aceptación y Diseño |
| :--- | :--- | :--- |
| **RNF-01** | Despliegue Unificado | La totalidad de la infraestructura y servicios se inicia de forma determinista ejecutando `docker compose up`. |
| **RNF-02** | Orden por Partición | Los eventos correspondientes a un mismo cliente se procesan de manera estrictamente secuencial utilizando `customerId` como clave de partición en Kafka (`message key`). |
| **RNF-03** | Idempotencia en Consumidores | Cada consumidor implementa deduplicación estricta: recibir un mensaje duplicado no produce efectos secundarios ni registros redundantes. |
| **RNF-04** | Aislamiento de Errores y DLQ | Si el procesamiento técnico de un mensaje falla 3 veces consecutivas, se envía a `<topic>.dlq` con metadatos del error sin bloquear el avance del offset de la partición. |
| **RNF-05** | Recuperación ante Caídas | Si un servicio se detiene y reinicia posteriormente, retoma la lectura desde su último committed offset sin omitir ningún mensaje pendiente. |
| **RNF-06** | Trazabilidad Distribuida | Cada evento incluye un `correlationId` unificado (idéntico al `activationId`) que permite reconstruir la traza punta a punta. |
| **RNF-07** | Versionado de Contratos | Las definiciones de eventos y DTOs residen en una biblioteca compartida (`libs/contracts`) con control explícito de versiones semánticas. |

---

## 06 Topics y Contratos de Eventos

### Especificación de Topics de Kafka
- **Particiones por topic:** 3 particiones.
- **Clave de mensaje (`message key`):** `customerId`.
- **Política de retención:** 7 días.

| Topic | Eventos Publicados | Productor | Consumidores (`consumer group`) |
| :--- | :--- | :--- | :--- |
| `activation.requested` | `ActivationRequested` | `activation-api` | `billing-svc`<br>`provisioning-svc`<br>`crm-analytics` |
| `billing.events` | `BillingAccountCreated`<br>`BillingFailed`<br>`BillingAccountCancelled` | `billing-service` | `activation-api`<br>`crm-analytics` |
| `provisioning.events` | `ProvisioningCompleted`<br>`ProvisioningFailed` | `provisioning-service` | `activation-api`<br>`crm-analytics` |
| `activation.events` | `ActivationCompleted`<br>`ActivationFailed` | `activation-api` | `notification-svc`<br>`billing-svc`<br>`crm-analytics` |
| `<topic>.dlq` | Mensajes con fallo técnico recurrente (3 reintentos) | Consumidor que detecta el fallo | Inspección manual y auditoría en Kafka UI |

### Formato del Sobre Estándar (Event Envelope)

Todos los eventos que circulan por la plataforma comparten la misma estructura envoltorio:

```json
{
  "eventId": "7c9e6679-7425-40de-944b-e07fc1f90ae7",
  "eventType": "ActivationRequested",
  "version": 1,
  "occurredAt": "2026-09-27T16:40:00Z",
  "correlationId": "act-0001",
  "customerId": "C-1234",
  "source": "activation-api",
  "payload": {
    "planId": "PLAN DIGITAL",
    "channel": "web",
    "simulateFailure": "none"
  }
}
```

### Diccionario de Campos del Envelope

| Campo | Tipo | Utilidad y Semántica |
| :--- | :--- | :--- |
| `eventId` | UUIDv4 | Identificador único del evento; base para la deduplicación e idempotencia. |
| `eventType` | String | Nombre del evento de dominio en tiempo pasado (ej. `ActivationRequested`). |
| `version` | Integer | Versión del contrato; habilita la evolución del esquema sin romper consumidores legados. |
| `occurredAt` | ISO8601 UTC | Marca temporal exacta de generación del evento. |
| `correlationId` | String | Identificador de correlación (coincide con el `activationId`); enlaza la saga en la timeline. |
| `customerId` | String | Identificador del cliente; utilizado como clave de partición en Kafka para garantizar orden relativo. |
| `source` | String | Nombre del servicio emisor del evento. |
| `payload` | Object | Datos específicos del dominio según el `eventType`. |
| `payload.simulateFailure` | String | Flag de pruebas: `"none"`, `"billing"` o `"provisioning"`. Instruye al microservicio a forzar una excepción controlada. |

### Convenciones de Diseño
- **Nombres de eventos:** Escritos en pasado participio (`Noun + VerbInPast`), reflejando hechos inmutables ya acaecidos en el sistema.
- **Nomenclatura de topics:** Estructura `<dominio>.<tipo>` (ejemplo: `activation.requested`, `billing.events`).
- **Evolución de contratos:** Cambios compatibles hacia atrás (backward-compatible) agregan campos opcionales; cambios incompatibles incrementan el campo `version`.

---

## 07 Flujos y Máquina de Estados

La saga de activación se gestiona mediante una coreografía coordinada por `activation-api`: la activación concluye exitosamente únicamente si **ambos** servicios (`billing` y `provisioning`) confirman resultado positivo. Cualquier reporte de error activa la compensación.

### Diagrama de Secuencia de la Saga

```mermaid
sequenceDiagram
    autonumber
    actor User as Demo UI (React)
    participant API as activation-api
    participant Kafka as Apache Kafka
    participant Billing as billing-service
    participant Prov as provisioning-service
    participant Notif as notification-service
    participant Mail as MailHog

    User->>API: POST /activations {customerId, planId, simulateFailure}
    API-->>User: 202 Accepted {activationId, status: "PENDING"}
    API->>Kafka: Publica ActivationRequested en activation.requested
    
    par Procesamiento en paralelo
        Kafka->>Billing: Consume ActivationRequested
        alt simulateFailure == "billing"
            Billing->>Kafka: Publica BillingFailed en billing.events
        else Éxito normal
            Billing->>Billing: Crea cuenta facturación (CREATED)
            Billing->>Kafka: Publica BillingAccountCreated en billing.events
        end
    and
        Kafka->>Prov: Consume ActivationRequested
        Prov->>Prov: Simula demora (1-3s)
        alt simulateFailure == "provisioning"
            Prov->>Kafka: Publica ProvisioningFailed en provisioning.events
        else Éxito normal
            Prov->>Prov: Registra orden aprovisionada
            Prov->>Kafka: Publica ProvisioningCompleted en provisioning.events
        end
    end

    Kafka->>API: Consume eventos de billing y provisioning
    API->>User: Emite actualizaciones intermedias vía WebSocket

    alt Camino Feliz (Billing OK y Provisioning OK)
        API->>API: Actualiza status = ACTIVE
        API->>Kafka: Publica ActivationCompleted en activation.events
        API->>User: WS: ActivationCompleted (Estado: ACTIVE)
        Kafka->>Notif: Consume ActivationCompleted
        Notif->>Mail: Despacha email de bienvenida
    else Camino con Falla (Cualquiera falló)
        API->>API: Actualiza status = FAILED
        API->>Kafka: Publica ActivationFailed en activation.events
        API->>User: WS: ActivationFailed (Estado: FAILED)
        
        par Manejo de Compensación y Error
            Kafka->>Billing: Consume ActivationFailed
            Billing->>Billing: Cancela cuenta creada (CANCELLED)
            Billing->>Kafka: Publica BillingAccountCancelled en billing.events
        and
            Kafka->>Notif: Consume ActivationFailed
            Notif->>Mail: Despacha email de notificación de error
        end
    end
```

### Tabla de Transición de Estados (`activations`)

| Estado | Evento Desencadenante | Condición / Acción | Próximo Estado |
| :--- | :--- | :--- | :--- |
| **`PENDING`** | `POST /activations` | Registro inicial creado; se publica `ActivationRequested`. | `IN_PROGRESS` |
| **`IN_PROGRESS`** | Recepción del primer resultado parcial | Arriba el resultado de `billing` o `provisioning` (pero no ambos). | `ACTIVE` o `FAILED` |
| **`ACTIVE`** | Recepción de ambos resultados en `OK` | Ambos servicios completaron exitosamente; se emite `ActivationCompleted`. | *Estado Final* |
| **`FAILED`** | Recepción de al menos un fallo | Al primer fallo recibido se emite `ActivationFailed` y se activa compensación. | *Estado Final* |

### Regla de Agregación en `activation-api`
1. Al recibir cada evento secundario, actualiza el objeto `steps` del documento en MongoDB (`steps.billing` y/o `steps.provisioning`).
2. **Criterio de Éxito:** Si ambos servicios reportan estado `"OK"`, transiciona la activación a `ACTIVE` y emite `ActivationCompleted`.
3. **Criterio de Falla Rápida (Fail-Fast):** En cuanto uno de los servicios reporte `"FAILED"` (o error equivalente), transiciona inmediatamente a `FAILED`, emite `ActivationFailed` y omite procesar lógicamente futuros resultados para esa activación (registrándolos únicamente en el log histórico).

### Caso Borde de Concurrencia
Si `provisioning-service` falla de inmediato mientras `billing-service` aún se encuentra procesando su transacción, `activation-api` publicará `ActivationFailed`. Es posible que `billing-service` consuma el evento de compensación antes de haber terminado de crear la cuenta original.  
**Solución requerida en Billing:** `billing-service` debe ser tolerante al desorden: si ya recibió la orden de compensación para ese `activationId`, debe asegurarse de no dejar la cuenta en estado `CREATED` (anulándola preventivamente o cancelándola si se crea a posteriori).

---

## 08 Modelo de Datos (MongoDB)

Siguiendo el principio de **Database-per-Service**, cada microservicio gestiona su propia base de datos o espacio de nombres aislado. Ningún servicio puede realizar queries directas sobre la base de otro componente.

### Catálogo de Colecciones e Índices

| Colección | Microservicio Responsable | Contenido y Propósito | Índices Requeridos |
| :--- | :--- | :--- | :--- |
| `activations` | `activation-api` | Estado de la activación, agregación de pasos e historial cronológico de eventos. | `_id: activationId`<br>`customerId: 1` |
| `billing_accounts` | `billing-service` | Registro de cuenta simulada con estado (`CREATED`, `CANCELLED`). | `activationId: 1` (Único) |
| `provisioning_orders` | `provisioning-service`| Orden técnica de aprovisionamiento de línea/servicios. | `activationId: 1` (Único) |
| `notifications` | `notification-service` | Registro de correos electrónicos despachados a MailHog. | `activationId: 1, eventType: 1` |
| `event_log` | `crm-analytics-service`| Almacén append-only de todos los eventos del sistema. | `eventId: 1` (Único)<br>`correlationId: 1` |
| `outbox` | Todos los que publican (`activation-api`, `billing`, `provisioning`) | Buffer de eventos pendientes de publicación atómica en Kafka. | `status: 1, createdAt: 1` |
| `processed_events`| Todos los consumidores | Registro de deduplicación de eventos consumidos. | `eventId: 1` (Único)<br>`createdAt: 1` (TTL: 7 días) |

### Estructura del Documento en `activations`

```json
{
  "_id": "act-0001",
  "customerId": "C-1234",
  "planId": "PLAN DIGITAL",
  "status": "ACTIVE",
  "simulateFailure": "none",
  "steps": {
    "billing": {
      "status": "OK",
      "at": "2026-09-27T16:40:02Z"
    },
    "provisioning": {
      "status": "OK",
      "at": "2026-09-27T16:40:03Z"
    }
  },
  "history": [
    { "eventType": "ActivationRequested", "at": "2026-09-27T16:40:00Z" },
    { "eventType": "BillingAccountCreated", "at": "2026-09-27T16:40:02Z" },
    { "eventType": "ProvisioningCompleted", "at": "2026-09-27T16:40:03Z" },
    { "eventType": "ActivationCompleted", "at": "2026-09-27T16:40:03Z" }
  ],
  "createdAt": "2026-09-27T16:40:00Z",
  "updatedAt": "2026-09-27T16:40:03Z"
}
```

> **Política de TTL:** El índice con TTL en `processed_events` se fija en **7 días** (`604800` segundos), coincidiendo exactamente con la retención máxima configurada en los topics de Kafka. Ningún evento más antiguo que la ventana de retención podrá volver a ser consumido.

---

## 09 Decisiones Técnicas y Mecanismos de Confiabilidad

### 1. Idempotencia en cada Consumidor
Kafka garantiza entrega bajo semántica **al menos una vez (at-least-once)**. Si un servicio se reinicia tras ejecutar su lógica de negocio pero antes de enviar el ACK/commit del offset a Kafka, recibirá nuevamente el mensaje.  
- **Mecanismo:** Cada consumidor intenta insertar el `eventId` en la colección `processed_events` (con índice único) dentro de la misma sesión transaccional de MongoDB donde ejecuta su efecto local.
- **Acción ante colisión:** Si MongoDB rechaza la operación por clave duplicada (`E11000 duplicate key error`), el consumidor asume que el evento ya fue aplicado, omite su procesamiento y ejecuta inmediatamente el commit del offset.

### 2. Reintentos y Dead Letter Queue (DLQ)
Ante un error técnico no controlado (ej. fallo transitorio de conexión a base de datos):
- El consumidor reintenta la operación **3 veces** aplicando retroceso exponencial con tiempos de espera crecientes: **1s, 2s y 4s**.
- Si la falla persiste tras el tercer reintento, el consumidor publica el payload original intacto en el topic `<topic>.dlq`, agregando cabeceras (`headers`) con el motivo del fallo, la traza de excepción y la marca temporal.
- Inmediatamente después, confirma el offset en el topic principal para evitar el bloqueo indefinido de la partición (evitando fallas de *head-of-line blocking*).
- **Importante:** Las fallas de negocio simuladas (`simulateFailure`) no se consideran errores técnicos y no van a la DLQ; deben publicarse normalmente como eventos de negocio (`BillingFailed`, `ProvisioningFailed`).

### 3. Patrón Transactional Outbox (Fase 4)
Para evitar discrepancias del tipo *dual-write* (guardar en base de datos pero caerse antes de emitir en Kafka):
- En las **Fases 1 a 3**, se persiste en MongoDB y se publica de forma directa en Kafka, asumiendo y documentando el riesgo de inconsistencia ante fallos abruptos del proceso.
- En la **Fase 4**, el evento se persiste en la colección `outbox` dentro de la transacción atómica de negocio de Mongo. Un proceso en segundo plano (polling cada 500 ms o Change Streams) lee los eventos en estado `PENDING`, los despacha a Kafka y actualiza su estado a `SENT`.

### 4. Cliente Kafka
Se utiliza el módulo oficial `@nestjs/microservices` configurado con el transporte Kafka (`ClientKafka` para publicación y `@EventPattern` para consumo), basado internamente en `kafkajs`.  
- **Nota técnica:** Adecuado para la POC. Si la solución escala hacia un piloto productivo, se recomienda evaluar el driver oficial de Confluent (`@confluentinc/kafka-javascript`) debido al mantenimiento discontinuo de `kafkajs`.

### Otras Decisiones de Diseño
- **Coreografía vs Orquestación:** Se adopta coreografía con agregador pasivo (`activation-api`). Otorga máxima independencia y desacople entre los componentes de negocio.
- **Manual Offset Commit:** Los offsets se confirman explícitamente tras culminar con éxito el procesamiento local de negocio y la verificación de idempotencia, nunca antes.
- **MongoDB Single-Node Replica Set:** Se configura Mongo en modo replica set de un nodo en Docker (`rs.initiate()`) para habilitar soporte nativo de transacciones ACID multi-documento.

---

## 10 Estructura del Repositorio y Entorno Local

### Árbol de Directorios del Monorepo

```text
activation-poc/
├── apps/
│   ├── activation-api/          # REST + WebSocket Gateway + Agregador de Saga
│   ├── billing-service/         # Microservicio de facturación y compensación
│   ├── provisioning-service/    # Microservicio de aprovisionamiento de línea
│   ├── notification-service/    # Consumidor de eventos y emisor de emails
│   ├── crm-analytics-service/   # Consumidor pasivo de auditoría/analítica
│   └── demo-ui/                 # Frontend React + Vite + socket.io-client
├── libs/
│   ├── contracts/               # Tipos de eventos TypeScript, Event Envelope, Topics
│   └── kafka-toolkit/           # Módulos comunes: Idempotencia, Reintentos, DLQ, Outbox
├── docker/
│   └── create-topics.sh         # Script para provisionar topics con 3 particiones
├── docker-compose.yml           # Definición de contenedores de infra y microservicios
└── docs/
    ├── architecture.md          # Especificación de arquitectura técnica
    └── demo-script.md           # Guión y pasos de ejecución de la demostración
```

### Componentes de Docker Compose

| Servicio | Imagen o Contexto de Build | Puerto Host | Descripción |
| :--- | :--- | :--- | :--- |
| `kafka` | `apache/kafka` (KRaft, 1 nodo) | `9092` | Broker principal de Apache Kafka sin ZooKeeper. |
| `kafka-init` | `apache/kafka` + `create-topics.sh` | — | Contenedor efímero que provisiona los topics con 3 particiones y finaliza. |
| `kafka-ui` | `kafbat/kafka-ui` | `8080` | Interfaz gráfica de administración y monitoreo de Kafka. |
| `mongo` | `mongo:7` (replica set de 1 nodo) | `27017` | Base de datos documental con soporte de transacciones multi-documento. |
| `mailhog` | `mailhog/mailhog` | `8025` (Web)<br>`1025` (SMTP) | Servidor SMTP simulado con webmail. |
| `activation-api` | `build apps/activation-api` | `3000` | API Gateway REST, WebSockets y agregador. |
| `billing-service` | `build apps/billing-service` | — | Consumidor/productor interno Kafka. |
| `provisioning-service` | `build apps/provisioning-service` | — | Consumidor/productor interno Kafka. |
| `notification-service` | `build apps/notification-service` | — | Consumidor interno Kafka. |
| `crm-analytics-service` | `build apps/crm-analytics-service` | — | Consumidor pasivo multicanal. |
| `demo-ui` | `build apps/demo-ui` | `5173` | Servidor frontend Vite en puerto 5173. |

### Variables de Entorno Globales
- `KAFKA_BROKERS=kafka:9092`
- `KAFKA_CLIENT_ID=<nombre-del-servicio>`
- `KAFKA_GROUP_ID=<nombre-del-consumer-group>`
- `MONGO_URI=mongodb://mongo:27017/?replicaSet=rs0`
- `MAILHOG_SMTP_HOST=mailhog`
- `MAILHOG_SMTP_PORT=1025`

---

## 11 Guión de la Demostración (Demo Script)

Se ejecuta con pantalla dividida: **Demo UI** a la izquierda (`http://localhost:5173`) y **Kafka UI** a la derecha (`http://localhost:8080`).

| # | Escenario | Acción Ejecutada | Resultado Visible | Concepto Distribuido Demostrado |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Camino Feliz** | Contratar un plan sin fallos (`simulateFailure = none`). | En UI: Timeline con 4 eventos en verde finalizando en `ACTIVE`.<br>En MailHog: Email de bienvenida recibido. | **Fan-out:** Un único evento inicial desencadena múltiples procesos asíncronos concurrentes. |
| **2** | **Fallo y Compensación** | Contratar forzando fallo en provisioning (`simulateFailure = provisioning`). | En UI: Timeline muestra `ProvisioningFailed` y `ActivationFailed`.<br>En MongoDB: Billing cancela la cuenta (`BillingAccountCancelled`).<br>En MailHog: Email avisando la falla. | **Saga Coreografiada:** Compensación y reversión automática sin llamadas directas entre microservicios. |
| **3** | **Servicio Caído (Resiliencia)** | Detener el contenedor de notificaciones, crear 3 contrataciones y reiniciar el contenedor. | Kafka UI muestra un **consumer lag** de 3 mensajes en `notification-svc`. Al reanudar el contenedor, se procesan los 3 correos sin pérdidas. | **Offset Management:** El broker desacopla la disponibilidad temporal; ningún evento se pierde ante desconexiones. |
| **4** | **Escalamiento Dinámico** | Levantar una segunda instancia del contenedor de billing (`--scale billing-service=2`). | En Kafka UI: Las 3 particiones del topic se rebalancean automáticamente (ej. 2 particiones a la instancia 1 y 1 a la instancia 2). | **Consumer Groups y Particionado:** Capacidad de escalabilidad horizontal elástica y rebalanceo automático. |
| **5** | **Nuevo Consumidor sin Interrupción** | Desplegar un servicio de fidelización (`loyalty-service`) con un nuevo grupo de consumidores configurado desde el inicio. | El nuevo servicio procesa todo el histórico acumulado sin requerir cambios ni reinicios en los demás sistemas. | **Log Replay & Immutability:** Capacidad de reproducir eventos pasados para alimentar nuevos modelos o servicios. |

### Comandos de Terminal para la Demostración

```bash
# Escenario 3: Detener y reiniciar notification-service
docker compose stop notification-service
# (Crear 3 activaciones desde la UI para observar el crecimiento del lag en Kafka UI)
docker compose start notification-service

# Escenario 4: Escalar billing-service a dos instancias
docker compose up -d --scale billing-service=2

# Escenario 5: Levantar servicio adicional de fidelización con auto.offset.reset=earliest
docker compose --profile loyalty up -d loyalty-service
```

> **Duración estimada de la demostración:** 15 minutos.

---

## 12 Plan de Fases, Criterios de Aceptación y Matriz de Riesgos

### Fases de Implementación

```mermaid
flowchart LR
    F1[Fase 1 · Base
- Docker Compose básico
- activation-api
- billing y provisioning
- Logs de camino feliz] -->|RF-01 a RF-05 OK| F2
    F2[Fase 2 · Visible
- UI React + WebSockets
- notification-service
- MailHog
- Fallos forzados
- Compensación] -->|Escenarios 1 y 2 presentables| F3
    F3[Fase 3 · Robusta
- Idempotencia
- Reintentos y DLQ
- crm-analytics
- loyalty-service
- Escenarios 3 a 5] -->|Escenarios 1 a 5 sin duplicados| F4
    F4[Fase 4 · Opcional / Piloto
- Outbox transaccional
- Confluent Schema Registry
- OpenTelemetry Tracing]
```

- **Fase 2:** Alcance mínimo para una presentación inicial funcional (MVP de la demo).
- **Fase 3:** Incorpora la robustez distribuida completa requerida para validar la materia.
- **Fase 4:** Reservada para evolución piloto productivo.

### Criterios de Aceptación de la POC
- [ ] `docker compose up` levanta la totalidad del entorno sin requerir pasos manuales adicionales.
- [ ] Los 5 escenarios del guión de demostración se ejecutan de punta a punta en menos de 15 minutos.
- [ ] Reenviar un evento ya consumido no genera cuentas duplicadas en billing ni emails redundantes en MailHog.
- [ ] Un mensaje malformado o con error irrecuperable es derivado a la DLQ sin bloquear el avance de la partición.
- [ ] Cada evento generado a lo largo de la saga puede ser correlacionado mediante su `correlationId`.

### Matriz de Riesgos y Mitigaciones

| Riesgo Técnico | Impacto | Estrategia de Mitigación |
| :--- | :--- | :--- |
| **Kafka tarda en arrancar y los servicios fallan al conectar** | La demostración no inicia; contenedores en bucle de reinicio. | Implementar `healthcheck` en el servicio de Kafka en `docker-compose.yml` y configurar `depends_on` con `condition: service_healthy` en todos los microservicios dependientes. |
| **Rebalanceo lento al escalar billing (Escenario 4)** | Pausa visible de varios segundos en el consumo. | Incorporar la explicación teórica del algoritmo de rebalanceo durante la presentación; calibrar `session.timeout.ms` y `heartbeat.interval.ms` a valores bajos para entornos locales. |
| **Transacciones de MongoDB requieren Replica Set** | Fallo crítico en transacciones de idempotencia y outbox en contenedores standalone. | Inicializar MongoDB en modo réplica set de un único nodo (`--replSet rs0` e script de inicialización con `rs.initiate()`) desde la Fase 1. |
| **Mantenimiento limitado de la librería `kafkajs`** | Generación de deuda técnica en caso de evolucionar la POC hacia producción. | Encapsular y desacoplar la lógica de conexión en el paquete interno `libs/kafka-toolkit` para facilitar su sustitución por el cliente de Confluent sin modificar los microservicios. |
| **Dependencia de la red local o recursos de hardware durante la demo** | Posible fallo en vivo por latencias o saturación de memoria. | Realizar una grabación previa completa en video de alta calidad ejecutando los 5 escenarios como respaldo de seguridad. |
