import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ClientKafka } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';
import { BillingAccount, BillingAccountDocument } from './billing-account.schema';
import { BillingStatus } from '@activation-poc/contracts';
import {
  Topics,
  ConsumerGroups,
  createEventEnvelope,
  envelopeToHeaders,
  ActivationRequestedPayload,
  BillingAccountCreatedPayload,
  BillingFailedPayload,
  BillingAccountCancelledPayload,
  EventEnvelope,
} from '@activation-poc/contracts';

@Injectable()
export class BillingService implements OnModuleInit {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    @InjectModel(BillingAccount.name) private readonly billingModel: Model<BillingAccountDocument>,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
    this.logger.log('Billing Service - Cliente Kafka conectado');
  }

  async handleActivationRequested(envelope: EventEnvelope): Promise<void> {
    const payload = envelope.payload as ActivationRequestedPayload;
    const { correlationId: activationId, customerId } = envelope;

    this.logger.log(`Procesando ActivationRequested para ${activationId}`);

    const existingAccount = await this.billingModel.findOne({ activationId });
    if (existingAccount) {
      this.logger.log(`Cuenta de facturación ya existe para ${activationId}, estado: ${existingAccount.status}`);
      
      if (existingAccount.status === BillingStatus.CANCELLED) {
        await this.publishBillingFailed(activationId, customerId, payload);
      } else {
        await this.publishBillingAccountCreated(activationId, customerId, payload);
      }
      return;
    }

    if (payload.simulateFailure === 'billing') {
      this.logger.warn(`Fallo simulado en billing para ${activationId}`);
      await this.publishBillingFailed(activationId, customerId, payload);
      return;
    }

    const billingAccountId = `bill-${randomUUID().slice(0, 8)}`;
    
    const billingAccount = new this.billingModel({
      _id: billingAccountId,
      activationId,
      customerId,
      planId: payload.planId,
      status: BillingStatus.CREATED,
    });

    await billingAccount.save();
    this.logger.log(`Cuenta de facturación creada: ${billingAccountId} para activación ${activationId}`);

    await this.publishBillingAccountCreated(activationId, customerId, payload);
  }

  async handleActivationFailed(envelope: EventEnvelope): Promise<void> {
    const payload = envelope.payload as any;
    const { correlationId: activationId, customerId } = envelope;

    this.logger.log(`Compensación solicitada para activación ${activationId}`);

    let billingAccount = await this.billingModel.findOne({ activationId });
    if (!billingAccount) {
      // Caso borde (consigna 07): la compensación llegó antes que ActivationRequested.
      // Dejamos un tombstone CANCELLED para que la cuenta nunca quede CREATED.
      this.logger.warn(`Compensación anticipada para ${activationId}: creando cuenta cancelada`);
      billingAccount = new this.billingModel({
        _id: `bill-${randomUUID().slice(0, 8)}`,
        activationId,
        customerId,
        planId: payload?.planId || '',
        status: BillingStatus.CANCELLED,
        cancellationReason: payload?.reason || 'Compensación anticipada por fallo en saga',
      });
      await billingAccount.save();
      return;
    }

    if (billingAccount.status === BillingStatus.CANCELLED) {
      this.logger.log(`Cuenta ya cancelada: ${activationId}`);
      return;
    }

    billingAccount.status = BillingStatus.CANCELLED;
    billingAccount.cancellationReason = payload.reason || 'Compensación por fallo en saga';
    await billingAccount.save();

    await this.publishBillingAccountCancelled(activationId, customerId, billingAccount._id, billingAccount.cancellationReason);
  }

  private async publishBillingAccountCreated(
    activationId: string,
    customerId: string,
    originalPayload: ActivationRequestedPayload,
  ): Promise<void> {
    const payload: BillingAccountCreatedPayload = {
      billingAccountId: `bill-${activationId.split('-')[1]}`,
      planId: originalPayload.planId,
    };

    const envelope = createEventEnvelope('BillingAccountCreated', payload, {
      correlationId: activationId,
      customerId,
      source: 'billing-service',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.BILLING_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }

  private async publishBillingFailed(
    activationId: string,
    customerId: string,
    originalPayload: ActivationRequestedPayload,
  ): Promise<void> {
    const payload: BillingFailedPayload = {
      planId: originalPayload.planId,
      reason: 'Fallo simulado en facturación',
      simulateFailure: originalPayload.simulateFailure,
    };

    const envelope = createEventEnvelope('BillingFailed', payload, {
      correlationId: activationId,
      customerId,
      source: 'billing-service',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.BILLING_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }

  private async publishBillingAccountCancelled(
    activationId: string,
    customerId: string,
    billingAccountId: string,
    reason: string,
  ): Promise<void> {
    const payload: BillingAccountCancelledPayload = {
      billingAccountId,
      reason,
    };

    const envelope = createEventEnvelope('BillingAccountCancelled', payload, {
      correlationId: activationId,
      customerId,
      source: 'billing-service',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.BILLING_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }
}