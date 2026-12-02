import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { EventEnvelope } from '@activation-poc/contracts';
import { LoyaltyEvent, LoyaltyEventDocument } from './loyalty-event.schema';

@Injectable()
export class LoyaltyService {
  private readonly logger = new Logger(LoyaltyService.name);

  constructor(
    @InjectModel(LoyaltyEvent.name) private readonly model: Model<LoyaltyEventDocument>,
  ) {}

  async handleEvent(envelope: EventEnvelope, topic: string): Promise<void> {
    await this.model.create({
      _id: envelope.eventId,
      eventId: envelope.eventId,
      eventType: envelope.eventType,
      correlationId: envelope.correlationId,
      customerId: envelope.customerId,
      topic,
    });
    this.logger.log(`Evento de fidelización registrado: ${envelope.eventType} (${envelope.eventId})`);
  }

  async countEvents(): Promise<number> {
    return this.model.countDocuments({});
  }
}
