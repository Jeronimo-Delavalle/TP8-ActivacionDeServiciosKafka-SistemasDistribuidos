import { Logger } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { EventEnvelope } from '@activation-poc/contracts';
import { ProcessedEventRepository } from './processed-event.repository';
import { RetryPolicy, ExponentialBackoffRetryPolicy, withRetry } from './retry-policy';
import { DlqPublisher } from './dlq-publisher';

export interface MessageHandlerContext {
  topic: string;
  headers: Record<string, string>;
  key: string | null;
}

export type EventHandler<T = any> = (
  envelope: EventEnvelope<T>,
  context: MessageHandlerContext,
) => Promise<void>;

export abstract class BaseEventConsumer {
  protected readonly logger = new Logger(this.constructor.name);

  constructor(
    protected readonly processedEventRepository: ProcessedEventRepository,
    protected readonly dlqPublisher: DlqPublisher,
    protected readonly retryPolicy: RetryPolicy = new ExponentialBackoffRetryPolicy(),
  ) {}

  async handleMessage(
    rawMessage: any,
    handler: EventHandler,
    topic: string,
  ): Promise<{ success: boolean; duplicate?: boolean }> {
    const envelope = this.parseEnvelope(rawMessage);
    const context = this.buildContext(rawMessage, envelope, topic);

    try {
      const isNew = await this.processedEventRepository.tryMarkAsProcessed(envelope.eventId);
      if (!isNew) {
        this.logger.debug(`Evento duplicado omitido: ${envelope.eventId} (${envelope.eventType})`);
        return { success: true, duplicate: true };
      }

      await withRetry(
        async () => {
          // Un mensaje sin eventType no es procesable: fallo técnico con reintentos y DLQ.
          if (!envelope.eventType) {
            throw new Error('Evento malformado: falta eventType');
          }
          await handler(envelope, context);
        },
        this.retryPolicy,
        `${this.constructor.name}:${envelope.eventType || 'sin-tipo'}`,
      );

      return { success: true };
    } catch (error) {
      this.logger.error(`Error procesando evento ${envelope.eventType}: ${error.message}`, error.stack);
      await this.dlqPublisher.publishToDlq(topic, rawMessage, error as Error, this.headersToRecord(rawMessage.headers));
      return { success: false };
    }
  }

  protected parseEnvelope(rawMessage: any): EventEnvelope {
    // Con @EventPattern/@MessagePattern Nest puede entregar el envelope directo
    // o el mensaje Kafka completo ({ value, headers, key }).
    if (rawMessage?.eventId) {
      return rawMessage as EventEnvelope;
    }
    if (rawMessage.value?.eventId) {
      return rawMessage.value as EventEnvelope;
    }

    const headers = this.headersToRecord(rawMessage.headers);
    return {
      eventId: headers['x-event-id'] || rawMessage.key || randomUUID(),
      eventType: headers['x-event-type'] || '',
      version: parseInt(headers['x-version'] || '1', 10),
      occurredAt: headers['x-occurred-at'] || new Date().toISOString(),
      correlationId: headers['x-correlation-id'] || '',
      customerId: headers['x-customer-id'] || '',
      source: headers['x-source'] || '',
      payload: rawMessage.value,
    };
  }

  protected buildContext(rawMessage: any, envelope: EventEnvelope, topic: string): MessageHandlerContext {
    return {
      topic,
      headers: this.headersToRecord(rawMessage.headers),
      key: rawMessage.key,
    };
  }

  protected headersToRecord(headers: any): Record<string, string> {
    if (!headers) return {};
    const result: Record<string, string> = {};
    for (const [key, value] of Object.entries(headers)) {
      if (Array.isArray(value) && value.length > 0) {
        result[key] = value[0].toString();
      } else if (Buffer.isBuffer(value)) {
        result[key] = value.toString();
      } else {
        result[key] = String(value);
      }
    }
    return result;
  }
}