import { NestFactory } from '@nestjs/core';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.connectMicroservice({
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
      // Escenario 5: consumidor nuevo que arranca desde el inicio del log.
      subscribe: { fromBeginning: true },
      run: { fromBeginning: true },
    },
  });

  const port = process.env.PORT || 3005;
  await app.listen(port);
  await app.startAllMicroservices();
  console.log(`🎁 Loyalty Service corriendo en puerto ${port}`);
}

bootstrap();
