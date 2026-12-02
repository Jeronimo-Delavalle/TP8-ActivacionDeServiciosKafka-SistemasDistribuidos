import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { Activation, ActivationSchema } from './activation.schema';
import { ActivationsService } from './activations.service';
import { ActivationsController } from './activations.controller';
import { ActivationConsumer } from '../kafka/activation-consumer';
import { ActivationGateway } from '../websocket/activation.gateway';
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
      { name: Activation.name, schema: ActivationSchema },
      { name: ProcessedEvent.name, schema: ProcessedEventSchema },
    ]),
    ClientsModule.registerAsync([
      {
        name: 'KAFKA_CLIENT',
        useFactory: () => ({
          transport: Transport.KAFKA,
          options: {
            client: {
              clientId: 'activation-api',
              brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
            },
            consumer: {
              groupId: 'activation-api',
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
  controllers: [ActivationsController, ActivationConsumer],
  providers: [
    ActivationsService,
    ActivationGateway,
    ProcessedEventRepository,
    DlqPublisher,
    EventProcessingService,
  ],
  exports: [ActivationsService, ActivationGateway],
})
export class ActivationsModule {}