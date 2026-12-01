import { Module } from '@nestjs/common';
import { GeoModule } from '../geo/geo.module';
import { PlacesModule } from '../places/places.module';
import { RagModule } from '../rag/rag.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { CHAT_TOOLS, LocalChatTools } from './chat.tools';
import { LlmService } from './llm.service';

@Module({
  imports: [PlacesModule, GeoModule, RagModule],
  controllers: [ChatController],
  providers: [
    LlmService,
    ChatService,
    LocalChatTools,
    { provide: CHAT_TOOLS, useExisting: LocalChatTools },
  ],
  exports: [LlmService],
})
export class ChatModule {}
