import { Injectable, NestInterceptor, ExecutionContext, CallHandler, Logger } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { ProcessedEventRepository } from './processed-event.repository';

export interface KafkaMessageContext {
  headers: Record<string, string[]>;
  key: string | null;
  value: any;
}

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private readonly logger = new Logger(IdempotencyInterceptor.name);

  constructor(private readonly processedEventRepository: ProcessedEventRepository) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const ctx = context.switchToHttp();
    const request = ctx.getRequest();
    
    const kafkaContext = this.extractKafkaContext(request);
    if (!kafkaContext) {
      return next.handle();
    }

    const eventId = this.extractEventId(kafkaContext);
    if (!eventId) {
      this.logger.warn('No se pudo extraer eventId del mensaje Kafka');
      return next.handle();
    }

    return new Observable((subscriber) => {
      this.processedEventRepository.tryMarkAsProcessed(eventId).then((isNew) => {
        if (!isNew) {
          this.logger.log(`Evento duplicado omitido: ${eventId}`);
          subscriber.next({ acknowledged: true, duplicate: true });
          subscriber.complete();
          return;
        }

        next.handle().pipe(
          tap({
            next: (result) => subscriber.next(result),
            error: (err) => subscriber.error(err),
            complete: () => subscriber.complete(),
          })
        ).subscribe(subscriber);
      }).catch((err) => subscriber.error(err));
    });
  }

  private extractKafkaContext(request: any): KafkaMessageContext | null {
    if (request?.kafkaMessage) {
      return request.kafkaMessage;
    }
    if (request?.message) {
      return request.message;
    }
    return null;
  }

  private extractEventId(context: KafkaMessageContext): string | null {
    if (context.headers?.['x-event-id']?.[0]) {
      return context.headers['x-event-id'][0];
    }
    if (context.value?.eventId) {
      return context.value.eventId;
    }
    return null;
  }
}