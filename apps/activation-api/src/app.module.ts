import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ActivationsModule } from './activations/activations.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://localhost:27017/activations_db?replicaSet=rs0'),
    ActivationsModule,
  ],
})
export class AppModule {}