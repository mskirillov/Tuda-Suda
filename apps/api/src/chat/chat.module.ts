import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { GeoModule } from '../geo/geo.module';
import { PlacesModule } from '../places/places.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RagModule } from '../rag/rag.module';
import { ChatController } from './chat.controller';
import { ChatService } from './chat.service';
import { CHAT_TOOLS, LocalChatTools } from './chat.tools';
import { LlmService } from './llm.service';
import { McpTools } from './mcp-tools';
import { RateLimitGuard } from './rate-limit.guard';

@Module({
  imports: [PlacesModule, GeoModule, RagModule, AuthModule, PrismaModule],
  controllers: [ChatController],
  providers: [
    LlmService,
    ChatService,
    LocalChatTools,
    McpTools,
    RateLimitGuard,
    { provide: CHAT_TOOLS, useExisting: McpTools },
  ],
  exports: [LlmService],
})
export class ChatModule {}
