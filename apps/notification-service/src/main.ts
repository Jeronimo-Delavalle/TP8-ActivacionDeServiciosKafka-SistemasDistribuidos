import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.connectMicroservice({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'notification-service',
        brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
      },
      consumer: {
        groupId: process.env.KAFKA_GROUP_ID || 'notification-svc',
        allowAutoTopicCreation: false,
      },
    },
  });
  const port = process.env.PORT || 3003;
  await app.listen(port);
  await app.startAllMicroservices();
  console.log(`📧 Notification Service corriendo en puerto ${port}`);
}

bootstrap();
