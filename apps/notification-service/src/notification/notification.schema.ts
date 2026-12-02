import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { NotificationType } from '@activation-poc/contracts';

@Schema({ collection: 'notifications', timestamps: true })
export class Notification extends Document<string> {
  @Prop({ required: true, type: String })
  declare _id: string;

  @Prop({ required: true, index: true })
  activationId: string;

  @Prop({ required: true })
  customerId: string;

  @Prop({ required: true, enum: NotificationType })
  type: NotificationType;

  @Prop({ required: true })
  emailTo: string;

  @Prop({ required: true })
  subject: string;

  @Prop({ required: true })
  body: string;

  @Prop({ required: true, default: 'SENT' })
  status: string;

  @Prop({ type: String })
  error: string;
}

export type NotificationDocument = Notification & Document<string>;

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ activationId: 1, eventType: 1 });
NotificationSchema.index({ customerId: 1 });