import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { Transport } from '@nestjs/microservices';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.enableCors({
    origin: '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  });

  app.useGlobalPipes(new ValidationPipe({
    whitelist: true,
    transform: true,
    forbidNonWhitelisted: true,
  }));

  app.setGlobalPrefix('api');

  // Los @MessagePattern sólo se activan si levantamos un microservicio Kafka.
  app.connectMicroservice({
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId: process.env.KAFKA_CLIENT_ID || 'activation-api',
        brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
      },
      consumer: {
        groupId: process.env.KAFKA_GROUP_ID || 'activation-api',
        allowAutoTopicCreation: false,
      },
    },
  });
  const port = process.env.PORT || 3000;
  await app.listen(port);
  await app.startAllMicroservices();
  console.log(`🚀 Activation API corriendo en http://localhost:${port}`);
  console.log(`📡 WebSocket disponible en ws://localhost:${port}/activations`);
}

bootstrap();
