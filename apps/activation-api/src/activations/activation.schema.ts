import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document, Types } from 'mongoose';
import { ActivationStatus, SimulateFailureMode } from '@activation-poc/contracts';

export interface ActivationStep {
  status: string;
  at: Date;
}

export interface ActivationHistoryEntry {
  eventType: string;
  at: Date;
}

@Schema({ collection: 'activations', timestamps: true })
export class Activation extends Document<string> {
  @Prop({ required: true, type: String })
  declare _id: string;

  @Prop({ required: true, index: true })
  customerId: string;

  @Prop({ required: true })
  planId: string;

  @Prop({ required: true, enum: ActivationStatus, default: ActivationStatus.PENDING })
  status: ActivationStatus;

  @Prop({ required: true, enum: SimulateFailureMode, default: SimulateFailureMode.NONE })
  simulateFailure: SimulateFailureMode;

  @Prop({ type: Object, default: {} })
  steps: {
    billing?: ActivationStep;
    provisioning?: ActivationStep;
  };

  @Prop({ type: [Object], default: [] })
  history: ActivationHistoryEntry[];

  // Los agrega mongoose automáticamente por `timestamps: true`.
  createdAt: Date;
  updatedAt: Date;
}

export type ActivationDocument = Activation & Document<string>;

export const ActivationSchema = SchemaFactory.createForClass(Activation);
ActivationSchema.index({ customerId: 1 });
ActivationSchema.index({ createdAt: 1 });