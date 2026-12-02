import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { ProvisioningOrder, ProvisioningOrderSchema } from './provisioning/provisioning-order.schema';
import { ProvisioningService } from './provisioning/provisioning.service';
import { ProvisioningConsumer } from './kafka/provisioning-consumer';
import {
  ProcessedEvent,
  ProcessedEventSchema,
  ProcessedEventRepository,
  DlqPublisher,
  EventProcessingService,
} from '@activation-poc/kafka-toolkit';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ProvisioningOrder.name, schema: ProvisioningOrderSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'provisioning-service',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: 'provisioning-svc',
              allowAutoTopicCreation: false,
            },
            producer: {
              allowAutoTopicCreation: false,
            },
          },
        }),
      },
    ]),
  ],
  controllers: [ProvisioningConsumer],
  providers: [
    ProvisioningService,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
  exports: [ProvisioningService],
})
export class ProvisioningModule {}