import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import * as nodemailer from 'nodemailer';
import { Notification, NotificationDocument } from './notification.schema';
import { NotificationType } from '@activation-poc/contracts';
import {
  Topics,
  createEventEnvelope,
  envelopeToHeaders,
  ActivationCompletedPayload,
  ActivationFailedPayload,
  EventEnvelope,
} from '@activation-poc/contracts';
import { ClientKafka } from '@nestjs/microservices';
import { Inject } from '@nestjs/common';
import { firstValueFrom } from 'rxjs';

@Injectable()
export class NotificationService implements OnModuleInit {
  private readonly logger = new Logger(NotificationService.name);
  private transporter: nodemailer.Transporter;

  constructor(
    @InjectModel(Notification.name) private readonly notificationModel: Model<NotificationDocument>,
    @Inject('KAFKA_CLIENT') private readonly kafkaClient: ClientKafka,
  ) {
    this.transporter = nodemailer.createTransport({
      host: process.env.MAILHOG_SMTP_HOST || 'localhost',
      port: parseInt(process.env.MAILHOG_SMTP_PORT || '1025', 10),
      secure: false,
    });
  }

  async onModuleInit(): Promise<void> {
    await this.kafkaClient.connect();
    this.logger.log('Notification Service - Cliente Kafka conectado');
  }

  async handleActivationEvent(envelope: EventEnvelope): Promise<void> {
    const { correlationId: activationId, customerId } = envelope;

    if (envelope.eventType === 'ActivationCompleted') {
      await this.sendWelcomeEmail(activationId, customerId, envelope.payload as ActivationCompletedPayload);
    } else if (envelope.eventType === 'ActivationFailed') {
      await this.sendFailureEmail(activationId, customerId, envelope.payload as ActivationFailedPayload);
    }
  }

  private async sendWelcomeEmail(
    activationId: string,
    customerId: string,
    payload: ActivationCompletedPayload,
  ): Promise<void> {
    const emailTo = `${customerId.toLowerCase()}@example.com`;
    const subject = `¡Bienvenido! Tu plan ${payload.planId} ha sido activado`;
    const body = `
      <h1>Activación Exitosa</h1>
      <p>Hola ${customerId},</p>
      <p>Tu plan <strong>${payload.planId}</strong> ha sido activado correctamente.</p>
      <p>ID de activación: ${activationId}</p>
      <p>Canal: ${payload.channel}</p>
      <hr>
      <p>Gracias por confiar en nosotros.</p>
    `;

    await this.sendAndRecordEmail(activationId, customerId, NotificationType.WELCOME, emailTo, subject, body);
  }

  private async sendFailureEmail(
    activationId: string,
    customerId: string,
    payload: ActivationFailedPayload,
  ): Promise<void> {
    const emailTo = `${customerId.toLowerCase()}@example.com`;
    const subject = `Error en la activación de tu plan ${payload.planId}`;
    const body = `
      <h1>Error en la Activación</h1>
      <p>Hola ${customerId},</p>
      <p>Lamentamos informarte que la activación de tu plan <strong>${payload.planId}</strong> ha fallado.</p>
      <p><strong>Motivo:</strong> ${payload.reason}</p>
      <p><strong>Paso fallido:</strong> ${payload.failedStep}</p>
      <p>ID de activación: ${activationId}</p>
      <hr>
      <p>Nuestro equipo técnico ha sido notificado. Por favor, intenta nuevamente más tarde o contacta a soporte.</p>
    `;

    await this.sendAndRecordEmail(activationId, customerId, NotificationType.FAILURE, emailTo, subject, body);
  }

  private async sendAndRecordEmail(
    activationId: string,
    customerId: string,
    type: NotificationType,
    emailTo: string,
    subject: string,
    body: string,
  ): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: 'noreply@activation-poc.local',
        to: emailTo,
        subject,
        html: body,
      });

      const notification = new this.notificationModel({
        _id: new Types.ObjectId().toString(),
        activationId,
        customerId,
        type,
        emailTo,
        subject,
        body,
        status: 'SENT',
      });

      await notification.save();
      this.logger.log(`Email ${type} enviado para activación ${activationId} a ${emailTo}`);
    } catch (error) {
      this.logger.error(`Error enviando email para ${activationId}: ${error.message}`);
      
      const notification = new this.notificationModel({
        _id: new Types.ObjectId().toString(),
        activationId,
        customerId,
        type,
        emailTo,
        subject,
        body,
        status: 'FAILED',
        error: error.message,
      });

      await notification.save();
    }
  }
}