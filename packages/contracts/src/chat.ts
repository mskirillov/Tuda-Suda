import { z } from 'zod';
import { LatLonSchema } from './common';
import { PlaceSchema } from './places';

export const CHAT_HISTORY_LIMIT = 30;

export const CHAT_SUGGESTIONS = [
  'Какие музеи посетить в Екатеринбурге?',
  'В каких парках погулять в Екатеринбурге?',
  'Где посидеть в кафе в Екатеринбурге?',
  'В какие театры сходить в Екатеринбурге?',
] as const;

export const ChatRequestSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().trim().min(1, 'Пустое сообщение').max(1000),
  location: LatLonSchema.optional(),
});
export type ChatRequest = z.infer<typeof ChatRequestSchema>;

export const ChatResponseSchema = z.object({
  conversationId: z.string(),
  reply: z.string(),
  places: z.array(PlaceSchema),
});
export type ChatResponse = z.infer<typeof ChatResponseSchema>;

export const ChatMessageSchema = z.object({
  id: z.string(),
  role: z.enum(['user', 'assistant']),
  content: z.string(),
  places: z.array(PlaceSchema),
  createdAt: z.string(),
});
export type ChatMessage = z.infer<typeof ChatMessageSchema>;

export const ConversationSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  updatedAt: z.string(),
});
export type ConversationSummary = z.infer<typeof ConversationSummarySchema>;

export const ConversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  messages: z.array(ChatMessageSchema),
});
export type Conversation = z.infer<typeof ConversationSchema>;
