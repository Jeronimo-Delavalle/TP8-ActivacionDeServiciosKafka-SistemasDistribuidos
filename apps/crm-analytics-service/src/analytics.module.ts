import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { EventLog, EventLogSchema } from './analytics/event-log.schema';
import { AnalyticsService } from './analytics/analytics.service';
import { AnalyticsConsumer } from './kafka/analytics-consumer';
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
      { name: EventLog.name, schema: EventLogSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'crm-analytics-service',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: 'crm-analytics',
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
  controllers: [AnalyticsConsumer],
  providers: [
    AnalyticsService,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}