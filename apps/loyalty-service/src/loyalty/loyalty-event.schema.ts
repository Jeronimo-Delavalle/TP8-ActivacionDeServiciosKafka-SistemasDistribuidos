import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

@Schema({ collection: 'loyalty_events', timestamps: true })
export class LoyaltyEvent extends Document<string> {
  @Prop({ required: true, type: String })
  declare _id: string;

  @Prop({ required: true, unique: true, index: true })
  eventId: string;

  @Prop({ required: true, index: true })
  eventType: string;

  @Prop({ required: true, index: true })
  correlationId: string;

  @Prop({ required: true, index: true })
  customerId: string;

  @Prop({ required: true })
  topic: string;
}

export type LoyaltyEventDocument = LoyaltyEvent & Document<string>;

export const LoyaltyEventSchema = SchemaFactory.createForClass(LoyaltyEvent);
