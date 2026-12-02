import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { LoyaltyEvent, LoyaltyEventSchema } from './loyalty/loyalty-event.schema';
import { LoyaltyService } from './loyalty/loyalty.service';
import { LoyaltyConsumer } from './kafka/loyalty-consumer';
import {
  ProcessedEvent,
  ProcessedEventSchema,
  ProcessedEventRepository,
  DlqPublisher,
  EventProcessingService,
} from '@activation-poc/kafka-toolkit';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.MONGO_URI || 'mongodb://localhost:27017/loyalty_db?replicaSet=rs0',
    ),
    MongooseModule.forFeature([
      { name: LoyaltyEvent.name, schema: LoyaltyEventSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: process.env.KAFKA_CLIENT_ID || 'loyalty-service',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: process.env.KAFKA_GROUP_ID || 'loyalty-svc',
              allowAutoTopicCreation: false,
            },
            producer: { allowAutoTopicCreation: false },
          },
        }),
      },
    ]),
  ],
  controllers: [LoyaltyConsumer],
  providers: [
    LoyaltyService,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
})
export class AppModule {}
