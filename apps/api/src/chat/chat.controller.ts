import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ChatRequestSchema, type ChatRequest } from '@tuda-suda/contracts';
import { JwtGuard, type AuthedRequest } from '../auth/jwt.guard';
import { OptionalJwtGuard } from '../auth/optional-jwt.guard';
import { UserId } from '../auth/user-id.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { ChatService } from './chat.service';
import { RateLimitGuard } from './rate-limit.guard';

@Controller('chat')
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(OptionalJwtGuard, RateLimitGuard)
  reply(
    @Req() request: AuthedRequest,
    @Body(new ZodPipe(ChatRequestSchema)) body: ChatRequest,
  ) {
    return this.chat.reply(body, request.user?.id);
  }

  @Get('conversations')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(JwtGuard)
  list(@UserId() userId: string) {
    return this.chat.listConversations(userId);
  }

  @Get('conversations/:id')
  @Header('Cache-Control', 'private, no-store')
  @UseGuards(OptionalJwtGuard)
  get(@Param('id') id: string, @Req() request: AuthedRequest) {
    return this.chat.getConversation(id, request.user?.id);
  }
}
