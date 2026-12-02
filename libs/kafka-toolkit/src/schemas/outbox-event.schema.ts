import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'outbox', timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } })
export class OutboxEvent extends Document<string> {
  @Prop({ required: true, index: true })
  eventId: string;

  @Prop({ required: true, index: true })
  eventType: string;

  @Prop({ required: true })
  topic: string;

  @Prop({ required: true, type: Object })
  payload: Record<string, any>;

  @Prop({ required: true, type: Object })
  headers: Record<string, string>;

  @Prop({ required: true, enum: ['PENDING', 'SENT', 'FAILED'], default: 'PENDING', index: true })
  status: 'PENDING' | 'SENT' | 'FAILED';

  @Prop({ type: Number, default: 0 })
  retryCount: number;

  @Prop({ type: String })
  lastError: string;

  @Prop({ type: Date })
  sentAt: Date;
}

export type OutboxEventDocument = OutboxEvent & Document<string>;

export const OutboxEventSchema = SchemaFactory.createForClass(OutboxEvent);
OutboxEventSchema.index({ createdAt: 1 });
OutboxEventSchema.index({ status: 1, createdAt: 1 });