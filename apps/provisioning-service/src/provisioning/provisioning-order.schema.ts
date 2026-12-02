import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';
import { ProvisioningStatus } from '@activation-poc/contracts';

@Schema({ collection: 'provisioning_orders', timestamps: true })
export class ProvisioningOrder extends Document<string> {
  @Prop({ required: true, type: String })
  declare _id: string;

  @Prop({ required: true, unique: true, index: true })
  activationId: string;

  @Prop({ required: true })
  customerId: string;

  @Prop({ required: true })
  planId: string;

  @Prop({ required: true })
  lineId: string;

  @Prop({ required: true, enum: ProvisioningStatus, default: ProvisioningStatus.COMPLETED })
  status: ProvisioningStatus;

  @Prop({ type: String })
  failureReason: string;
}

export type ProvisioningOrderDocument = ProvisioningOrder & Document<string>;

export const ProvisioningOrderSchema = SchemaFactory.createForClass(ProvisioningOrder);
ProvisioningOrderSchema.index({ activationId: 1 }, { unique: true });
ProvisioningOrderSchema.index({ customerId: 1 });