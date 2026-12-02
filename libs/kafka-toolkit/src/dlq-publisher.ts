import { Inject, Injectable, Logger } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';

@Injectable()
export class DlqPublisher {
  private readonly logger = new Logger(DlqPublisher.name);

  constructor(
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async publishToDlq(
    originalTopic: string,
    message: any,
    error: Error,
    headers: Record<string, string> = {},
  ): Promise<void> {
    const dlqTopic = `${originalTopic}.dlq`;
    
    const dlqHeaders = {
      ...headers,
      'x-dlq-original-topic': originalTopic,
      'x-dlq-error-message': error.message,
      'x-dlq-error-stack': error.stack || '',
      'x-dlq-failed-at': new Date().toISOString(),
    };

    try {
      await this.kafkaClient.emit(dlqTopic, {
        value: message,
        headers: dlqHeaders,
      }).toPromise();
      
      this.logger.warn(`Mensaje enviado a DLQ: ${dlqTopic}`, { originalTopic, error: error.message });
    } catch (dlqError) {
      this.logger.error(`Error crítico enviando a DLQ: ${dlqTopic}`, dlqError);
    }
  }
}