import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventLog, EventLogDocument } from './event-log.schema';
import { EventEnvelope } from '@activation-poc/contracts';
import { Topics } from '@activation-poc/contracts';

@Injectable()
export class AnalyticsService implements OnModuleInit {
  private readonly logger = new Logger(AnalyticsService.name);
  private processedCount = 0;

  constructor(
    @InjectModel(EventLog.name) private readonly eventLogModel: Model<EventLogDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    this.logger.log('CRM Analytics Service iniciado - consumiendo todos los topics');
  }

  async handleEvent(envelope: EventEnvelope, topic: string): Promise<void> {
    try {
      await this.eventLogModel.updateOne(
        { eventId: envelope.eventId },
        {
          $setOnInsert: {
            eventId: envelope.eventId,
            eventType: envelope.eventType,
            version: envelope.version,
            occurredAt: new Date(envelope.occurredAt),
            correlationId: envelope.correlationId,
            customerId: envelope.customerId,
            source: envelope.source,
            payload: envelope.payload,
          },
        },
        { upsert: true },
      ).exec();

      this.processedCount++;
      if (this.processedCount % 10 === 0) {
        this.logger.log(`Eventos procesados: ${this.processedCount} (último: ${envelope.eventType} desde ${topic})`);
      }
    } catch (error) {
      if (error.code === 11000) {
        this.logger.debug(`Evento duplicado ignorado: ${envelope.eventId}`);
      } else {
        this.logger.error(`Error guardando evento ${envelope.eventId}: ${error.message}`);
      }
    }
  }

  async getEventsByCorrelationId(correlationId: string): Promise<EventLogDocument[]> {
    return this.eventLogModel.find({ correlationId }).sort({ occurredAt: 1 }).exec();
  }

  async getEventsByCustomerId(customerId: string): Promise<EventLogDocument[]> {
    return this.eventLogModel.find({ customerId }).sort({ occurredAt: -1 }).limit(100).exec();
  }

  async getAllEvents(limit: number = 100): Promise<EventLogDocument[]> {
    return this.eventLogModel.find().sort({ occurredAt: -1 }).limit(limit).exec();
  }

  async getStats(): Promise<{ total: number; byType: Record<string, number>; bySource: Record<string, number> }> {
    const total = await this.eventLogModel.countDocuments();
    
    const byTypeAgg = await this.eventLogModel.aggregate([
      { $group: { _id: '$eventType', count: { $sum: 1 } } },
    ]);
    
    const bySourceAgg = await this.eventLogModel.aggregate([
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]);

    return {
      total,
      byType: Object.fromEntries(byTypeAgg.map((x) => [x._id, x.count])),
      bySource: Object.fromEntries(bySourceAgg.map((x) => [x._id, x.count])),
    };
  }
}