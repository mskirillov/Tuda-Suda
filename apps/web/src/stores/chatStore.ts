import type { ChatMessage, ChatRequest } from '@tuda-suda/contracts';
import { create } from 'zustand';
import { getConversation, sendChat } from '@/lib/api/chat';
import { useMapStore } from './mapStore';

type ChatStatus = 'idle' | 'loading' | 'opening' | 'error';
type ChatAction =
  { type: 'send'; request: ChatRequest } | { type: 'open'; id: string };

interface ChatState {
  conversationId: string | null;
  messages: ChatMessage[];
  status: ChatStatus;
  error: string | null;
  failedAction: ChatAction | null;
  send: (text: string) => Promise<void>;
  openConversation: (id: string) => Promise<void>;
  retry: () => Promise<void>;
  reset: () => void;
}

const initialState: Pick<
  ChatState,
  'conversationId' | 'messages' | 'status' | 'error' | 'failedAction'
> = {
  conversationId: null,
  messages: [],
  status: 'idle',
  error: null,
  failedAction: null,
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
  let expirationTimer: ReturnType<typeof setTimeout> | undefined;

  function expireLivePlaces() {
    clearTimeout(expirationTimer);
    const now = Date.now();
    const map = useMapStore.getState();
    let nextExpiration = Infinity;
    let changed = false;
    const messages = get().messages.map((message) => {
      const places = message.places.filter(({ yandexSearchExpiresAt }) => {
        if (yandexSearchExpiresAt === undefined) return true;
        if (yandexSearchExpiresAt <= now) return false;
        nextExpiration = Math.min(nextExpiration, yandexSearchExpiresAt);
        return true;
      });
      if (places.length === message.places.length) return message;
      changed = true;
      if (map.places === message.places) map.setPlaces(places);
      return { ...message, places };
    });
    if (changed) set({ messages });
    if (Number.isFinite(nextExpiration)) {
      expirationTimer = setTimeout(expireLivePlaces, nextExpiration - now);
    }
  }

  async function run(action: ChatAction): Promise<void> {
    activeRequest?.abort();
    const controller = new AbortController();
    activeRequest = controller;
    const opening = action.type === 'open';
    set({
      status: opening ? 'opening' : 'loading',
      error: null,
      failedAction: null,
    });

    try {
      if (opening) {
        const { id, messages } = await getConversation(
          action.id,
          controller.signal,
        );
        if (activeRequest !== controller) return;

        const lastPlaces = messages.findLast(
          (message) =>
            message.role === 'assistant' && message.places.length > 0,
        )?.places;
        const map = useMapStore.getState();
        if (
          lastPlaces ||
          get().messages.some(({ places }) => places === map.places)
        ) {
          map.setPlaces(lastPlaces ?? []);
        }
        set({ conversationId: id, messages, status: 'idle' });
        expireLivePlaces();
        return;
      }

      const response = await sendChat(action.request, controller.signal);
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
      expireLivePlaces();
    } catch (error) {
      if (activeRequest !== controller) return;

      set({
        status: 'error',
        error:
          error instanceof Error
            ? error.message
            : opening
              ? 'Не удалось открыть диалог'
              : 'Не удалось получить ответ',
        failedAction: action,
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
      if (!message || status === 'loading' || status === 'opening') return;

      const location = useMapStore.getState().userLocation;
      set((state) => ({
        messages: [...state.messages, makeMessage('user', message)],
      }));
      await run({
        type: 'send',
        request: {
          message,
          conversationId: conversationId ?? undefined,
          location: location ?? undefined,
        },
      });
    },
    openConversation: (id) => run({ type: 'open', id }),
    retry: async () => {
      const { status, failedAction } = get();
      if (status === 'error' && failedAction) await run(failedAction);
    },
    reset: () => {
      activeRequest?.abort();
      activeRequest = null;
      clearTimeout(expirationTimer);
      const map = useMapStore.getState();
      if (get().messages.some(({ places }) => places === map.places)) {
        map.setPlaces([]);
      }
      set(initialState);
    },
  };
});
