import { Provider } from '@nestjs/common';
import { ClientKafka, ClientProviderOptions, Transport } from '@nestjs/microservices';

export const KAFKA_CLIENT_TOKEN = 'KAFKA_CLIENT';

export function getKafkaClientOptions(clientId: string, groupId: string): ClientProviderOptions {
  return {
    name: KAFKA_CLIENT_TOKEN,
    transport: Transport.KAFKA,
    options: {
      client: {
        clientId,
        brokers: [process.env.KAFKA_BROKERS || 'localhost:9092'],
      },
      consumer: {
        groupId,
        allowAutoTopicCreation: false,
        sessionTimeout: 30000,
        heartbeatInterval: 3000,
      },
      producer: {
        allowAutoTopicCreation: false,
        transactionTimeout: 30000,
      },
    },
  };
}

export function createKafkaClientProvider(clientId: string, groupId: string): Provider {
  return {
    provide: KAFKA_CLIENT_TOKEN,
    useFactory: (): ClientKafka => {
      const options = getKafkaClientOptions(clientId, groupId) as any;
      return new ClientKafka(options.options);
    },
  };
}
