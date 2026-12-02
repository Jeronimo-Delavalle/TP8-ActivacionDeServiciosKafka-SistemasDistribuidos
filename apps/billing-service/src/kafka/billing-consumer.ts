import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { BillingService } from '../billing/billing.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';

@Controller()
export class BillingConsumer implements OnModuleInit {
  constructor(
    private readonly billingService: BillingService,
    private readonly processor: EventProcessingService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  @EventPattern('activation.requested')
  async handleActivationRequested(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.billingService.handleActivationRequested(envelope),
      context.getTopic(),
    );
  }

  @EventPattern('activation.events')
  async handleActivationEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      async (envelope) => {
        // Sólo la compensación es acción de negocio; los demás eventos se ignoran (pero se deduplican).
        if (envelope.eventType === 'ActivationFailed') {
          await this.billingService.handleActivationFailed(envelope);
        }
      },
      context.getTopic(),
    );
  }
}
