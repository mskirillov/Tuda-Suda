import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import OpenAI from 'openai';
import type {
  ChatCompletionMessage,
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletionToolChoiceOption,
} from 'openai/resources/chat/completions';
import { env } from '../config/env';

@Injectable()
export class LlmService {
  private readonly client = env.OPENAI_API_KEY.trim()
    ? new OpenAI({
        apiKey: env.OPENAI_API_KEY.trim(),
        baseURL: env.OPENAI_BASE_URL,
        timeout: 30_000,
        maxRetries: 1,
      })
    : undefined;

  async complete(
    messages: ChatCompletionMessageParam[],
    tools: ChatCompletionTool[],
    toolChoice: ChatCompletionToolChoiceOption = 'auto',
  ): Promise<ChatCompletionMessage> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'ИИ не настроен: нет OPENAI_API_KEY',
      );
    }

    try {
      const result = await this.client.chat.completions.create({
        model: env.LLM_MODEL,
        messages,
        ...(tools.length > 0 ? { tools, tool_choice: toolChoice } : {}),
      });
      const message = result.choices?.[0]?.message;
      if (message?.role === 'assistant') return message;
    } catch {
      throw new BadGatewayException('Не удалось получить ответ от ИИ');
    }

    throw new BadGatewayException('Провайдер ИИ вернул неожиданный ответ');
  }
}
