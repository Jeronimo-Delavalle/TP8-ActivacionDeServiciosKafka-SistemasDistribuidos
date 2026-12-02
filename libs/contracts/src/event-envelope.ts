function randomUUID(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (character) => {
    const value = Math.floor(Math.random() * 16);
    return (character === 'x' ? value : (value & 0x3) | 0x8).toString(16);
  });
}

export interface EventHeaders {
  'x-event-id': string;
  'x-event-type': string;
  'x-version': string;
  'x-occurred-at': string;
  'x-correlation-id': string;
  'x-customer-id': string;
  'x-source': string;
}

export interface EventEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  version: number;
  occurredAt: string;
  correlationId: string;
  customerId: string;
  source: string;
  payload: T;
}

export function createEventEnvelope<T>(
  eventType: string,
  payload: T,
  options: {
    correlationId: string;
    customerId: string;
    source: string;
    version?: number;
  }
): EventEnvelope<T> {
  return {
    eventId: randomUUID(),
    eventType,
    version: options.version ?? 1,
    occurredAt: new Date().toISOString(),
    correlationId: options.correlationId,
    customerId: options.customerId,
    source: options.source,
    payload,
  };
}

export function envelopeToHeaders(envelope: EventEnvelope): EventHeaders {
  return {
    'x-event-id': envelope.eventId,
    'x-event-type': envelope.eventType,
    'x-version': String(envelope.version),
    'x-occurred-at': envelope.occurredAt,
    'x-correlation-id': envelope.correlationId,
    'x-customer-id': envelope.customerId,
    'x-source': envelope.source,
  };
}

export function headersToEnvelope<T>(headers: Record<string, string>, payload: T): EventEnvelope<T> {
  return {
    eventId: headers['x-event-id'] ?? '',
    eventType: headers['x-event-type'] ?? '',
    version: parseInt(headers['x-version'] ?? '1', 10),
    occurredAt: headers['x-occurred-at'] ?? '',
    correlationId: headers['x-correlation-id'] ?? '',
    customerId: headers['x-customer-id'] ?? '',
    source: headers['x-source'] ?? '',
    payload,
  };
}