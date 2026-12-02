import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AnalyticsModule } from './analytics.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGO_URI || 'mongodb://localhost:27017/analytics_db?replicaSet=rs0'),
    AnalyticsModule,
  ],
})
export class AppModule {}