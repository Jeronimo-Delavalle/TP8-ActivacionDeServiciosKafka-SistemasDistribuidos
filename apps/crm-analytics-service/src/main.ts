import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.connectMicroservice({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'crm-analytics-service',
        brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
      },
      consumer: {
        groupId: process.env.KAFKA_GROUP_ID || 'crm-analytics',
        allowAutoTopicCreation: false,
      },
      // RF-10: el auditor arranca desde el inicio del log para poder reproducir el histórico.
      // Los duplicados se descartan con processed_events (idempotencia por eventId).
      subscribe: { fromBeginning: true },
      run: { fromBeginning: true },
    },
  });
  const port = process.env.PORT || 3004;
  await app.listen(port);
  await app.startAllMicroservices();
  console.log(`📊 CRM Analytics Service corriendo en puerto ${port}`);
}

bootstrap();
