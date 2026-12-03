import {
  CHAT_HISTORY_LIMIT,
  ConversationSummarySchema,
  type ConversationSummary,
} from '@tuda-suda/contracts';
import { z } from 'zod';

const STORAGE_KEY = 'tuda-suda-guest-chat-history';
const GuestHistorySchema = z.array(ConversationSummarySchema);

export function readGuestChatHistory(): ConversationSummary[] {
  try {
    const json = localStorage.getItem(STORAGE_KEY);
    return GuestHistorySchema.parse(json ? JSON.parse(json) : []).slice(
      0,
      CHAT_HISTORY_LIMIT,
    );
  } catch {
    return [];
  }
}

export function rememberGuestConversation(conversation: ConversationSummary) {
  const previous = readGuestChatHistory().filter(
    ({ id }) => id !== conversation.id,
  );
  const items = [conversation, ...previous]
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
    .slice(0, CHAT_HISTORY_LIMIT);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Chat remains available in browsers that block local storage.
  }
}
