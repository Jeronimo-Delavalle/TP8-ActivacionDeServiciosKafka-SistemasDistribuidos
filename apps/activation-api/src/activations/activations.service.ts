import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ClientKafka } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { firstValueFrom } from 'rxjs';
import {
  Activation,
  ActivationDocument,
  ActivationStep,
  ActivationHistoryEntry,
} from './activation.schema';
import {
  ActivationStatus,
  SimulateFailureMode,
  Topics,
  ConsumerGroups,
  createEventEnvelope,
  envelopeToHeaders,
  ActivationRequestedPayload,
  BillingAccountCreatedPayload,
  BillingFailedPayload,
  ProvisioningCompletedPayload,
  ProvisioningFailedPayload,
  ActivationCompletedPayload,
  ActivationFailedPayload,
  EventEnvelope,
} from '@activation-poc/contracts';
import { ActivationGateway } from '../websocket/activation.gateway';

@Injectable()
export class ActivationsService implements OnModuleInit {
  private readonly logger = new Logger(ActivationsService.name);
  private readonly pendingActivations = new Map<string, { billing?: boolean; provisioning?: boolean }>();

  constructor(
    @InjectModel(Activation.name) private readonly activationModel: Model<ActivationDocument>,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
    private readonly gateway: ActivationGateway,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
    this.logger.log('Cliente Kafka conectado');
  }

  async createActivation(
    customerId: string,
    planId: string,
    simulateFailure: SimulateFailureMode = SimulateFailureMode.NONE,
  ): Promise<{ activationId: string; status: string }> {
    const activationId = `act-${randomUUID().slice(0, 8)}`;
    
    const activation = new this.activationModel({
      _id: activationId,
      customerId,
      planId,
      simulateFailure,
      status: ActivationStatus.PENDING,
      steps: {},
      history: [{ eventType: 'ActivationRequested', at: new Date() }],
    });
    
    await activation.save();
    this.logger.log(`Activación creada: ${activationId} para cliente ${customerId}`);

    await this.publishActivationRequested(activationId, customerId, planId, simulateFailure);
    
    this.pendingActivations.set(activationId, {});
    
    await this.updateActivationStatus(activationId, ActivationStatus.IN_PROGRESS, {
      eventType: 'ActivationRequested',
      at: new Date(),
    });

    // RF-02: la respuesta HTTP es 202 con el estado inicial PENDING.
    return { activationId, status: ActivationStatus.PENDING };
  }

  private async publishActivationRequested(
    activationId: string,
    customerId: string,
    planId: string,
    simulateFailure: SimulateFailureMode,
  ): Promise<void> {
    const payload: ActivationRequestedPayload = {
      planId,
      channel: 'web',
      simulateFailure,
    };

    const envelope = createEventEnvelope('ActivationRequested', payload, {
      correlationId: activationId,
      customerId,
      source: 'activation-api',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.ACTIVATION_REQUESTED, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );
  }

  async handleBillingResult(envelope: EventEnvelope): Promise<void> {
    const { correlationId, customerId } = envelope;
    const activationId = correlationId;

    this.logger.log(`Recibido resultado de billing para ${activationId}: ${envelope.eventType}`);

    if (!await this.activationModel.exists({ _id: activationId })) {
      this.logger.warn(`Activación no encontrada: ${activationId}`);
      return;
    }

    if (!this.pendingActivations.has(activationId)) {
      this.pendingActivations.set(activationId, {});
    }
    const pending = this.pendingActivations.get(activationId)!;

    // Update parcial para no sobrescribir el paso que pudo escribir el otro consumidor.
    if (envelope.eventType === 'BillingAccountCreated') {
      await this.activationModel.updateOne(
        { _id: activationId },
        {
          $set: { 'steps.billing': { status: 'OK', at: new Date() } },
          $push: { history: { eventType: 'BillingAccountCreated', at: new Date() } },
        },
      );
      pending.billing = true;
    } else if (envelope.eventType === 'BillingFailed') {
      await this.activationModel.updateOne(
        { _id: activationId },
        {
          $set: { 'steps.billing': { status: 'FAILED', at: new Date() } },
          $push: { history: { eventType: 'BillingFailed', at: new Date() } },
        },
      );
      pending.billing = false;
    }

    const activation = await this.activationModel.findById(activationId);
    if (!activation) return;
    await this.gateway.emitActivationUpdate(activationId, activation);

    if (activation.status === ActivationStatus.ACTIVE || activation.status === ActivationStatus.FAILED) {
      // Fail-fast: la saga ya se resolvió; el resultado tardío queda sólo en el historial.
      this.pendingActivations.delete(activationId);
      return;
    }

    if (envelope.eventType === 'BillingFailed') {
      this.pendingActivations.delete(activationId);
      await this.failActivation(activation, customerId, false, true);
      return;
    }

    await this.checkAndResolveSaga(activationId, customerId);
  }

  async handleProvisioningResult(envelope: EventEnvelope): Promise<void> {
    const { correlationId, customerId } = envelope;
    const activationId = correlationId;

    this.logger.log(`Recibido resultado de provisioning para ${activationId}: ${envelope.eventType}`);

    if (!await this.activationModel.exists({ _id: activationId })) {
      this.logger.warn(`Activación no encontrada: ${activationId}`);
      return;
    }

    if (!this.pendingActivations.has(activationId)) {
      this.pendingActivations.set(activationId, {});
    }
    const pending = this.pendingActivations.get(activationId)!;

    if (envelope.eventType === 'ProvisioningCompleted') {
      await this.activationModel.updateOne(
        { _id: activationId },
        {
          $set: { 'steps.provisioning': { status: 'OK', at: new Date() } },
          $push: { history: { eventType: 'ProvisioningCompleted', at: new Date() } },
        },
      );
      pending.provisioning = true;
    } else if (envelope.eventType === 'ProvisioningFailed') {
      await this.activationModel.updateOne(
        { _id: activationId },
        {
          $set: { 'steps.provisioning': { status: 'FAILED', at: new Date() } },
          $push: { history: { eventType: 'ProvisioningFailed', at: new Date() } },
        },
      );
      pending.provisioning = false;
    }

    const activation = await this.activationModel.findById(activationId);
    if (!activation) return;
    await this.gateway.emitActivationUpdate(activationId, activation);

    if (activation.status === ActivationStatus.ACTIVE || activation.status === ActivationStatus.FAILED) {
      this.pendingActivations.delete(activationId);
      return;
    }

    if (envelope.eventType === 'ProvisioningFailed') {
      this.pendingActivations.delete(activationId);
      await this.failActivation(activation, customerId, true, false);
      return;
    }

    await this.checkAndResolveSaga(activationId, customerId);
  }

  private async checkAndResolveSaga(activationId: string, customerId: string): Promise<void> {
    const pending = this.pendingActivations.get(activationId);
    if (!pending) return;

    const hasBilling = pending.billing !== undefined;
    const hasProvisioning = pending.provisioning !== undefined;

    if (!hasBilling || !hasProvisioning) {
      return;
    }

    const billingOk = pending.billing === true;
    const provisioningOk = pending.provisioning === true;

    this.pendingActivations.delete(activationId);

    const activation = await this.activationModel.findById(activationId);
    if (!activation) return;
    if (activation.status === ActivationStatus.ACTIVE || activation.status === ActivationStatus.FAILED) {
      return;
    }

    if (billingOk && provisioningOk) {
      await this.completeActivation(activation, customerId);
    } else {
      await this.failActivation(activation, customerId, billingOk, provisioningOk);
    }
  }

  private async completeActivation(activation: ActivationDocument, customerId: string): Promise<void> {
    activation.status = ActivationStatus.ACTIVE;
    activation.history.push({ eventType: 'ActivationCompleted', at: new Date() });
    await activation.save();

    const payload: ActivationCompletedPayload = {
      planId: activation.planId,
      channel: 'web',
    };

    const envelope = createEventEnvelope('ActivationCompleted', payload, {
      correlationId: activation._id,
      customerId,
      source: 'activation-api',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.ACTIVATION_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );

    await this.gateway.emitActivationUpdate(activation._id, activation);
    this.logger.log(`Activación completada exitosamente: ${activation._id}`);
  }

  private async failActivation(
    activation: ActivationDocument,
    customerId: string,
    billingOk: boolean,
    provisioningOk: boolean,
  ): Promise<void> {
    activation.status = ActivationStatus.FAILED;
    const failedStep = billingOk ? 'provisioning' : 'billing';
    activation.history.push({ eventType: 'ActivationFailed', at: new Date() });
    await activation.save();

    const payload: ActivationFailedPayload = {
      planId: activation.planId,
      channel: 'web',
      reason: `${failedStep} falló`,
      failedStep: failedStep as 'billing' | 'provisioning',
      simulateFailure: activation.simulateFailure,
    };

    const envelope = createEventEnvelope('ActivationFailed', payload, {
      correlationId: activation._id,
      customerId,
      source: 'activation-api',
    });

    await firstValueFrom(
      this.kafkaClient.emit(Topics.ACTIVATION_EVENTS, {
        value: envelope,
        headers: envelopeToHeaders(envelope),
        key: customerId,
      }),
    );

    await this.gateway.emitActivationUpdate(activation._id, activation);
    this.logger.log(`Activación fallida: ${activation._id} (paso fallido: ${failedStep})`);
  }

  private async updateActivationStatus(
    activationId: string,
    status: ActivationStatus,
    historyEntry: ActivationHistoryEntry,
  ): Promise<void> {
    await this.activationModel.findByIdAndUpdate(activationId, {
      status,
      $push: { history: historyEntry },
    });
    const activation = await this.activationModel.findById(activationId);
    if (activation) {
      await this.gateway.emitActivationUpdate(activationId, activation);
    }
  }

  async findById(activationId: string): Promise<ActivationDocument | null> {
    return this.activationModel.findById(activationId).exec();
  }

  async findByCustomerId(customerId: string): Promise<ActivationDocument[]> {
    return this.activationModel.find({ customerId }).sort({ createdAt: -1 }).exec();
  }
}