import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'event_log', timestamps: { createdAt: 'createdAt', updatedAt: false } })
export class EventLog extends Document {
  @Prop({ required: true, unique: true, index: true })
  eventId: string;

  @Prop({ required: true, index: true })
  eventType: string;

  @Prop({ required: true })
  version: number;

  @Prop({ required: true })
  occurredAt: Date;

  @Prop({ required: true, index: true })
  correlationId: string;

  @Prop({ required: true, index: true })
  customerId: string;

  @Prop({ required: true })
  source: string;

  @Prop({ required: true, type: Object })
  payload: Record<string, any>;
}

export type EventLogDocument = EventLog & Document;

export const EventLogSchema = SchemaFactory.createForClass(EventLog);
EventLogSchema.index({ correlationId: 1 });
EventLogSchema.index({ customerId: 1 });
EventLogSchema.index({ occurredAt: 1 });