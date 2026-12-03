import { z } from 'zod';
import { LatLonSchema } from './common';
import { PlaceSchema, type PlaceCategory } from './places';

export const CHAT_HISTORY_LIMIT = 30;

export const CHAT_SUGGESTIONS = [
  {
    message: 'Какие музеи посетить в Екатеринбурге?',
    category: 'museum',
    searchText: 'музей',
    reply:
      'Вот несколько музеев Екатеринбурга. Посмотри в карточках, о чём экспозиции и где они находятся.',
  },
  {
    message: 'В каких парках погулять в Екатеринбурге?',
    category: 'park',
    searchText: 'парк',
    reply: 'Вот парки Екатеринбурга, которые можно добавить в маршрут прогулки.',
  },
  {
    message: 'Где посидеть в кафе в Екатеринбурге?',
    category: 'cafe',
    searchText: 'кафе',
    reply:
      'Вот несколько кафе Екатеринбурга. Адреса и сведения о каждом месте есть в карточках.',
  },
  {
    message: 'В какие театры сходить в Екатеринбурге?',
    category: 'theatre',
    searchText: 'театр',
    reply:
      'Вот несколько театров Екатеринбурга. Выбери площадку, а затем посмотри её афишу.',
  },
] satisfies {
  message: string;
  category: PlaceCategory;
  searchText: string;
  reply: string;
}[];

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
