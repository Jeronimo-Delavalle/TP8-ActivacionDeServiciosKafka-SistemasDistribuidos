import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { NotificationService } from '../notification/notification.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';

@Controller()
export class NotificationConsumer implements OnModuleInit {
  constructor(
    private readonly notificationService: NotificationService,
    private readonly processor: EventProcessingService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  @EventPattern('activation.events')
  async handleActivationEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.notificationService.handleActivationEvent(envelope),
      context.getTopic(),
    );
  }
}
