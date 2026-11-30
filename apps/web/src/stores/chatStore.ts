import type { ChatMessage, ChatRequest } from '@tuda-suda/contracts';
import { create } from 'zustand';
import { sendChat } from '@/lib/api/chat';
import { useMapStore } from './mapStore';

type ChatStatus = 'idle' | 'loading' | 'error';

interface ChatState {
  conversationId: string | null;
  messages: ChatMessage[];
  status: ChatStatus;
  error: string | null;
  failedRequest: ChatRequest | null;
  send: (text: string) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
}

const initialState: Pick<
  ChatState,
  'conversationId' | 'messages' | 'status' | 'error' | 'failedRequest'
> = {
  conversationId: null,
  messages: [],
  status: 'idle',
  error: null,
  failedRequest: null,
};

let nextMessageId = 0;

function makeMessage(
  role: ChatMessage['role'],
  content: string,
  places: ChatMessage['places'] = [],
): ChatMessage {
  return {
    id: `local-${++nextMessageId}`,
    role,
    content,
    places,
    createdAt: new Date().toISOString(),
  };
}

export const useChatStore = create<ChatState>()((set, get) => {
  let activeRequest: AbortController | null = null;

  async function run(request: ChatRequest): Promise<void> {
    const controller = new AbortController();
    activeRequest = controller;
    set({ status: 'loading', error: null, failedRequest: null });

    try {
      const response = await sendChat(request, controller.signal);
      if (activeRequest !== controller) return;

      set((state) => ({
        conversationId: response.conversationId,
        messages: [
          ...state.messages,
          makeMessage('assistant', response.reply, response.places),
        ],
        status: 'idle',
      }));
      if (response.places.length > 0) {
        useMapStore.getState().setPlaces(response.places);
      }
    } catch (error) {
      if (activeRequest !== controller) return;

      set({
        status: 'error',
        error:
          error instanceof Error ? error.message : 'Не удалось получить ответ',
        failedRequest: request,
      });
    } finally {
      if (activeRequest === controller) activeRequest = null;
    }
  }

  return {
    ...initialState,
    send: async (text) => {
      const message = text.trim();
      const { conversationId, status } = get();
      if (!message || status === 'loading') return;

      const location = useMapStore.getState().userLocation;
      set((state) => ({
        messages: [...state.messages, makeMessage('user', message)],
      }));
      await run({
        message,
        conversationId: conversationId ?? undefined,
        location: location ?? undefined,
      });
    },
    retry: async () => {
      const { status, failedRequest } = get();
      if (status === 'error' && failedRequest) await run(failedRequest);
    },
    reset: () => {
      activeRequest?.abort();
      activeRequest = null;
      set(initialState);
    },
  };
});
