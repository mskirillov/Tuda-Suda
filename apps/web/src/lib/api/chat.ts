import {
  ChatResponseSchema,
  ConversationSchema,
  ConversationSummarySchema,
  type ChatRequest,
  type ChatResponse,
} from '@tuda-suda/contracts';
import { z } from 'zod';
import { USE_MOCKS } from '@/lib/config';
import { mockChat } from '@/lib/mocks/chat';
import { request } from './client';

const ConversationListSchema = z.array(ConversationSummarySchema);

export async function listConversations(signal?: AbortSignal) {
  if (USE_MOCKS) return [];
  return request('/chat/conversations', ConversationListSchema, { signal });
}

export function getConversation(id: string, signal?: AbortSignal) {
  return request(
    `/chat/conversations/${encodeURIComponent(id)}`,
    ConversationSchema,
    { signal },
  );
}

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
