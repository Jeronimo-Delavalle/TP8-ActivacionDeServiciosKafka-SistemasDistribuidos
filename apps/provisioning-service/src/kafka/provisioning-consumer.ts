import { Controller, Inject, OnModuleInit } from '@nestjs/common';
import { ClientKafka, Ctx, EventPattern, KafkaContext, Payload } from '@nestjs/microservices';
import { ProvisioningService } from '../provisioning/provisioning.service';
import { EventProcessingService } from '@activation-poc/kafka-toolkit';

@Controller()
export class ProvisioningConsumer implements OnModuleInit {
  constructor(
    private readonly provisioningService: ProvisioningService,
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
      (envelope) => this.provisioningService.handleActivationRequested(envelope),
      context.getTopic(),
    );
  }
}
