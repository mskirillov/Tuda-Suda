import {
  ChatResponseSchema,
  type ChatRequest,
  type ChatResponse,
} from '@tuda-suda/contracts';
import { USE_MOCKS } from '@/lib/config';
import { mockChat } from '@/lib/mocks/chat';
import { request } from './client';

export async function sendChat(
  body: ChatRequest,
  signal?: AbortSignal,
): Promise<ChatResponse> {
  if (USE_MOCKS) {
    await new Promise<void>((resolve) => setTimeout(resolve, 600));
    signal?.throwIfAborted();
    return mockChat(body);
  }

  return request('/chat', ChatResponseSchema, {
    method: 'POST',
    body: JSON.stringify(body),
    signal,
  });
}
