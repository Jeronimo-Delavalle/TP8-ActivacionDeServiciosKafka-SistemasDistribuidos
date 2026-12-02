import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { AnalyticsService } from '../analytics/analytics.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';
import { Topics } from '@activation-poc/contracts';

@Controller()
export class AnalyticsConsumer implements OnModuleInit {
  constructor(
    private readonly analyticsService: AnalyticsService,
    private readonly processor: EventProcessingService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  // Nest guarda una sola metadata por método: hace falta un handler por tópico.
  @EventPattern(Topics.ACTIVATION_REQUESTED)
  async handleActivationRequested(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.handleEvent(message, context);
  }

  @EventPattern(Topics.BILLING_EVENTS)
  async handleBillingEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.handleEvent(message, context);
  }

  @EventPattern(Topics.PROVISIONING_EVENTS)
  async handleProvisioningEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.handleEvent(message, context);
  }

  @EventPattern(Topics.ACTIVATION_EVENTS)
  async handleActivationEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.handleEvent(message, context);
  }

  private async handleEvent(message: any, context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.analyticsService.handleEvent(envelope, context.getTopic()),
      context.getTopic(),
    );
  }
}
