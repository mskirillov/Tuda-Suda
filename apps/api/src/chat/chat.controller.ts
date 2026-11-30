import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ChatRequestSchema, type ChatRequest } from '@tuda-suda/contracts';
import { ZodPipe } from '../common/zod.pipe';
import { ChatService } from './chat.service';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  reply(@Body(new ZodPipe(ChatRequestSchema)) request: ChatRequest) {
    return this.chat.reply(request);
  }
}
