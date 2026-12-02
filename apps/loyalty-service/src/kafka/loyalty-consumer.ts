import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { LoyaltyService } from '../loyalty/loyalty.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';
import { Topics } from '@activation-poc/contracts';

@Controller()
export class LoyaltyConsumer implements OnModuleInit {
  constructor(
    private readonly loyaltyService: LoyaltyService,
    private readonly processor: EventProcessingService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  @EventPattern(Topics.ACTIVATION_EVENTS)
  async handleActivationEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.loyaltyService.handleEvent(envelope, context.getTopic()),
      context.getTopic(),
    );
  }
}
