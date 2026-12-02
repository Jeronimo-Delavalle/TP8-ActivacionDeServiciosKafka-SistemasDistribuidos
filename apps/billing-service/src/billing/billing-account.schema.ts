import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { BillingStatus } from '@activation-poc/contracts';

@Schema({ collection: 'billing_accounts', timestamps: true })
export class BillingAccount extends Document<string> {
  @Prop({ required: true, type: String })
  declare _id: string;

  @Prop({ required: true, unique: true, index: true })
  activationId: string;

  @Prop({ required: true })
  customerId: string;

  @Prop({ required: true })
  planId: string;

  @Prop({ required: true, enum: BillingStatus, default: BillingStatus.CREATED })
  status: BillingStatus;

  @Prop({ type: String })
  cancellationReason: string;
}

export type BillingAccountDocument = BillingAccount & Document<string>;

export const BillingAccountSchema = SchemaFactory.createForClass(BillingAccount);
BillingAccountSchema.index({ activationId: 1 }, { unique: true });
BillingAccountSchema.index({ customerId: 1 });