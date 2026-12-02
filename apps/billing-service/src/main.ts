import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.connectMicroservice({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'billing-service',
        brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
      },
      consumer: {
        groupId: process.env.KAFKA_GROUP_ID || 'billing-svc',
        allowAutoTopicCreation: false,
      },
    },
  });
  const port = process.env.PORT || 3001;
  await app.listen(port);
  await app.startAllMicroservices();
  console.log(`💰 Billing Service corriendo en puerto ${port}`);
}

bootstrap();
