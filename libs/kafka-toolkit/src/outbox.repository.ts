import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { OutboxEvent, OutboxEventDocument } from './schemas/outbox-event.schema';
import { EventHeaders, createEventEnvelope, envelopeToHeaders } from '@activation-poc/contracts';

export interface OutboxRecord {
  eventId: string;
  eventType: string;
  topic: string;
  payload: any;
  headers: EventHeaders;
}

@Injectable()
export class OutboxRepository {
  constructor(
    @InjectModel(OutboxEvent.name) private readonly model: Model<OutboxEventDocument>,
  ) {}

  async save(record: OutboxRecord): Promise<void> {
    await this.model.create({
      _id: new Types.ObjectId(),
      eventId: record.eventId,
      eventType: record.eventType,
      topic: record.topic,
      payload: record.payload,
      headers: record.headers,
      status: 'PENDING',
      retryCount: 0,
    });
  }

  async saveInTransaction(
    session: any,
    record: OutboxRecord,
  ): Promise<void> {
    await this.model.create([{
      _id: new Types.ObjectId(),
      eventId: record.eventId,
      eventType: record.eventType,
      topic: record.topic,
      payload: record.payload,
      headers: record.headers,
      status: 'PENDING',
      retryCount: 0,
    }], { session });
  }

  async findPending(limit: number = 100): Promise<OutboxEventDocument[]> {
    return this.model
      .find({ status: 'PENDING' })
      .sort({ createdAt: 1 })
      .limit(limit)
      .exec();
  }

  async markAsSent(eventId: string): Promise<void> {
    await this.model.updateOne(
      { eventId },
      { status: 'SENT', sentAt: new Date() },
    ).exec();
  }

  async markAsFailed(eventId: string, error: string): Promise<void> {
    await this.model.updateOne(
      { eventId },
      { 
        status: 'FAILED', 
        lastError: error,
        $inc: { retryCount: 1 },
      },
    ).exec();
  }
}