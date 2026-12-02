import { Injectable, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { ProcessedEvent, ProcessedEventDocument } from './schemas/processed-event.schema';

@Injectable()
export class ProcessedEventRepository {
  private readonly logger = new Logger(ProcessedEventRepository.name);

  constructor(
    @InjectModel(ProcessedEvent.name) private readonly model: Model<ProcessedEventDocument>,
  ) {}

  async tryMarkAsProcessed(eventId: string): Promise<boolean> {
    try {
      await this.model.create({ eventId, processedAt: new Date() });
      return true;
    } catch (error: any) {
      if (error.code === 11000) {
        this.logger.debug(`Evento duplicado detectado: ${eventId}`);
        return false;
      }
      throw error;
    }
  }

  async isProcessed(eventId: string): Promise<boolean> {
    const count = await this.model.countDocuments({ eventId }).limit(1);
    return count > 0;
  }
}