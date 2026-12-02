import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { Inject } from '@nestjs/common';
import { ClientKafka } from '@nestjs/microservices';
import { OutboxRepository } from './outbox.repository';

@Injectable()
export class OutboxProcessor implements OnModuleInit {
  private readonly logger = new Logger(OutboxProcessor.name);
  private readonly POLL_INTERVAL_MS = 500;
  private readonly BATCH_SIZE = 50;
  private isRunning = false;

  constructor(
    private readonly outboxRepository: OutboxRepository,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    this.startPolling();
  }

  private startPolling(): void {
    if (this.isRunning) return;
    this.isRunning = true;
    this.pollLoop();
  }

  private async pollLoop(): Promise<void> {
    while (this.isRunning) {
      try {
        await this.processBatch();
      } catch (error) {
        this.logger.error('Error en procesamiento de outbox', error);
      }
      await new Promise((resolve) => setTimeout(resolve, this.POLL_INTERVAL_MS));
    }
  }

  private async processBatch(): Promise<void> {
    const pendingEvents = await this.outboxRepository.findPending(this.BATCH_SIZE);
    
    for (const event of pendingEvents) {
      try {
        const headers = Object.entries(event.headers).map(([key, value]) => ({
          key,
          value: Buffer.from(String(value)),
        }));

        await this.kafkaClient.emit(event.topic, {
          value: event.payload,
          headers,
        }).toPromise();

        await this.outboxRepository.markAsSent(event.eventId);
        this.logger.debug(`Evento publicado desde outbox: ${event.eventType} (${event.eventId})`);
      } catch (error) {
        this.logger.error(`Error publicando evento ${event.eventId}: ${error.message}`);
        await this.outboxRepository.markAsFailed(event.eventId, error.message);
      }
    }
  }

  stop(): void {
    this.isRunning = false;
  }
}