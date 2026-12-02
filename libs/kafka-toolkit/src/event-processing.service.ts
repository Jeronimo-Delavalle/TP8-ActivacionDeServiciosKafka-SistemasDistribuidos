import { Injectable } from '@nestjs/common';
import { BaseEventConsumer } from './base-event-consumer';
import { DlqPublisher } from './dlq-publisher';
import { ProcessedEventRepository } from './processed-event.repository';

/**
 * Servicio concrete que los controllers de los microservicios inyectan para
 * ejecutar sus handlers con idempotencia, reintentos y DLQ.
 */
@Injectable()
export class EventProcessingService extends BaseEventConsumer {
  constructor(
    repository: ProcessedEventRepository,
    dlqPublisher: DlqPublisher,
  ) {
    super(repository, dlqPublisher);
  }
}
