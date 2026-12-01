import { Module } from '@nestjs/common';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { PrismaModule } from './prisma/prisma.module';
import { HealthModule } from './health/health.module';
import { PlacesModule } from './places/places.module';
import { GeoModule } from './geo/geo.module';
import { ChatModule } from './chat/chat.module';
import { RagModule } from './rag/rag.module';
import { RagIndexWorker } from './rag/rag-index.worker';
import { AuthModule } from './auth/auth.module';
import { TripsModule } from './trips/trips.module';

@Module({
  imports: [
    PrismaModule,
    HealthModule,
    PlacesModule,
    GeoModule,
    ChatModule,
    RagModule,
    AuthModule,
    TripsModule,
  ],
  controllers: [AppController],
  providers: [AppService, RagIndexWorker],
})
export class AppModule {}
