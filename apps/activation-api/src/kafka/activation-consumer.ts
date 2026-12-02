import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { ActivationsService } from '../activations/activations.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';

@Controller()
export class ActivationConsumer implements OnModuleInit {
  constructor(
    private readonly activationsService: ActivationsService,
    private readonly processor: EventProcessingService,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
  }

  @EventPattern('billing.events')
  async handleBillingEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.activationsService.handleBillingResult(envelope),
      context.getTopic(),
    );
  }

  @EventPattern('provisioning.events')
  async handleProvisioningEvent(@Payload() message: any, @Ctx() context: KafkaContext): Promise<void> {
    await this.processor.handleMessage(
      message,
      (envelope) => this.activationsService.handleProvisioningResult(envelope),
      context.getTopic(),
    );
  }
}
