import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ProvisioningModule } from './provisioning.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://localhost:27017/provisioning_db?replicaSet=rs0'),
    ProvisioningModule,
  ],
})
export class AppModule {}