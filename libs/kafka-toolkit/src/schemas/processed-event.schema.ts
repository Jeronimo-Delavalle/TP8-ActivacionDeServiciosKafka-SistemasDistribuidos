import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'processed_events', timestamps: { createdAt: 'createdAt', updatedAt: false } })
export class ProcessedEvent extends Document<string> {
  @Prop({ required: true, unique: true, index: true })
  eventId: string;

  @Prop({ required: true })
  processedAt: Date;
}

export type ProcessedEventDocument = ProcessedEvent & Document<string>;

export const ProcessedEventSchema = SchemaFactory.createForClass(ProcessedEvent);
ProcessedEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 604800 });