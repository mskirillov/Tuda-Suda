import { Module } from '@nestjs/common';
import { PlacesModule } from '../places/places.module';
import { PrismaModule } from '../prisma/prisma.module';
import { EmbeddingsService } from './embeddings.service';
import { RagController } from './rag.controller';
import { RagService } from './rag.service';

@Module({
  imports: [PrismaModule, PlacesModule],
  controllers: [RagController],
  providers: [EmbeddingsService, RagService],
  exports: [RagService],
})
export class RagModule {}
