import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ClientKafka } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';
import { randomUUID } from 'crypto';
import { ProvisioningOrder, ProvisioningOrderDocument } from './provisioning-order.schema';
import { ProvisioningStatus } from '@activation-poc/contracts';
import {
  Topics,
  createEventEnvelope,
  envelopeToHeaders,
  ActivationRequestedPayload,
  ProvisioningCompletedPayload,
  ProvisioningFailedPayload,
  EventEnvelope,
} from '@activation-poc/contracts';

@Injectable()
export class ProvisioningService implements OnModuleInit {
  private readonly logger = new Logger(ProvisioningService.name);

  constructor(
    @InjectModel(ProvisioningOrder.name) private readonly provisioningModel: Model<ProvisioningOrderDocument>,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
    this.logger.log('Provisioning Service - Cliente Kafka conectado');
  }

  async handleActivationRequested(envelope: EventEnvelope): Promise<void> {
    const payload = envelope.payload as ActivationRequestedPayload;
    const { correlationId: activationId, customerId } = envelope;

    this.logger.log(`Procesando ActivationRequested para ${activationId}`);

    const existingOrder = await this.provisioningModel.findOne({ activationId });
    if (existingOrder) {
      this.logger.log(`Orden de aprovisionamiento ya existe para ${activationId}`);
      if (existingOrder.status === ProvisioningStatus.COMPLETED) {
        await this.publishProvisioningCompleted(
          activationId,
          customerId,
          payload,
          existingOrder._id,
          existingOrder.lineId,
        );
      } else {
        await this.publishProvisioningFailed(activationId, customerId, payload);
      }
      return;
    }

    const delayMs = Math.floor(Math.random() * 2000) + 1000;
    this.logger.log(`Simulando latencia de aprovisionamiento: ${delayMs}ms`);
    await new Promise((resolve) => setTimeout(resolve, delayMs));

    if (payload.simulateFailure === 'provisioning') {
      this.logger.warn(`Fallo simulado en provisioning para ${activationId}`);
      await this.publishProvisioningFailed(activationId, customerId, payload);
      return;
    }

    const provisioningOrderId = `prov-${randomUUID().slice(0, 8)}`;
    const lineId = `LINE-${randomUUID().slice(0, 6).toUpperCase()}`;
    
    const provisioningOrder = new this.provisioningModel({
      _id: provisioningOrderId,
      activationId,
      customerId,
      planId: payload.planId,
      lineId,
      status: ProvisioningStatus.COMPLETED,
    });

    await provisioningOrder.save();
    this.logger.log(`Orden de aprovisionamiento creada: ${provisioningOrderId} (línea: ${lineId})`);

    await this.publishProvisioningCompleted(activationId, customerId, payload, provisioningOrderId, lineId);
  }

  private async publishProvisioningCompleted(
    activationId: string,
    customerId: string,
    originalPayload: ActivationRequestedPayload,
    provisioningOrderId: string,
    lineId: string,
  ): Promise<void> {
    const payload: ProvisioningCompletedPayload = {
      provisioningOrderId,
      lineId,
    };

    const envelope = createEventEnvelope('ProvisioningCompleted', payload, {
      correlationId: activationId,
      customerId,
      source: 'provisioning-service',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.PROVISIONING_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }

  private async publishProvisioningFailed(
    activationId: string,
    customerId: string,
    originalPayload: ActivationRequestedPayload,
  ): Promise<void> {
    const payload: ProvisioningFailedPayload = {
      reason: 'Fallo simulado en aprovisionamiento',
      simulateFailure: originalPayload.simulateFailure,
    };

    const envelope = createEventEnvelope('ProvisioningFailed', payload, {
      correlationId: activationId,
      customerId,
      source: 'provisioning-service',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.PROVISIONING_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }
}