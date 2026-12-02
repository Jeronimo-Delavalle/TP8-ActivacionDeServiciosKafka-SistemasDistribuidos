import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { BillingAccount, BillingAccountSchema } from './billing/billing-account.schema';
import { BillingService } from './billing/billing.service';
import { BillingConsumer } from './kafka/billing-consumer';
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
      { name: BillingAccount.name, schema: BillingAccountSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'billing-service',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: 'billing-svc',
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
  controllers: [BillingConsumer],
  providers: [
    BillingService,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
  exports: [BillingService],
})
export class BillingModule {}