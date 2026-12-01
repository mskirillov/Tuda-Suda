import { Module } from '@nestjs/common';
import { GeoModule } from '../geo/geo.module';
import { PlacesModule } from '../places/places.module';
import { RagModule } from '../rag/rag.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { CHAT_TOOLS, LocalChatTools } from './chat.tools';
import { LlmService } from './llm.service';
import { McpTools } from './mcp-tools';

@Module({
  imports: [PlacesModule, GeoModule, RagModule],
  controllers: [ChatController],
  providers: [
    LlmService,
    ChatService,
    LocalChatTools,
    McpTools,
    { provide: CHAT_TOOLS, useExisting: McpTools },
  ],
  exports: [LlmService],
})
export class ChatModule {}
