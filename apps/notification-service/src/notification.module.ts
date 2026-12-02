import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { Notification, NotificationSchema } from './notification/notification.schema';
import { NotificationService } from './notification/notification.service';
import { NotificationConsumer } from './kafka/notification-consumer';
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
      { name: Notification.name, schema: NotificationSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'notification-service',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: 'notification-svc',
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
  controllers: [NotificationConsumer],
  providers: [
    NotificationService,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
  exports: [NotificationService],
})
export class NotificationModule {}