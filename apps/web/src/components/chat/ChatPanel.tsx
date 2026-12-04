'use client';

import { CHAT_SUGGESTIONS } from '@tuda-suda/contracts';
import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { USE_MOCKS } from '@/lib/config';
import { rememberGuestConversation } from '@/lib/guestChatHistory';
import { useAuthStore } from '@/stores/authStore';
import { useChatStore } from '@/stores/chatStore';
import { ChatHistory } from './ChatHistory';
import { MessageBubble } from './MessageBubble';
import styles from './chat.module.css';

export function ChatPanel() {
  const userId = useAuthStore((state) => state.user?.id);
  return <ChatPanelContent key={userId} />;
}

function ChatPanelContent() {
  const ready = useAuthStore((state) => state.ready);
  const guest = useAuthStore((state) => !state.token);
  const canReadHistory = ready && (!USE_MOCKS || !guest);
  const conversationId = useChatStore((state) => state.conversationId);
  const messages = useChatStore((state) => state.messages);
  const status = useChatStore((state) => state.status);
  const error = useChatStore((state) => state.error);
  const send = useChatStore((state) => state.send);
  const openConversation = useChatStore((state) => state.openConversation);
  const retry = useChatStore((state) => state.retry);
  const reset = useChatStore((state) => state.reset);
  const [draft, setDraft] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = status === 'loading' || status === 'opening';

  useEffect(() => {
    if (!ready || !guest || USE_MOCKS || !conversationId) return;
    const first = messages.find(({ role }) => role === 'user');
    const last = messages.at(-1);
    if (first && last?.role === 'assistant') {
      rememberGuestConversation({
        id: conversationId,
        title: Array.from(first.content).slice(0, 60).join(''),
        updatedAt: last.createdAt,
      });
    }
  }, [ready, guest, conversationId, messages]);

  useEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages.length, status]);

  function submit(text: string) {
    if (!ready || busy || !text.trim()) return;
    void send(text);
    setDraft('');
    inputRef.current?.focus();
  }

  function startNewChat() {
    reset();
    setDraft('');
    inputRef.current?.focus();
  }

  return (
    <div className={styles.panel}>
      {(canReadHistory || messages.length > 0 || busy) && (
        <div className={styles.toolbar}>
          {canReadHistory && (
            <ChatHistory
              activeId={conversationId}
              guest={guest}
              disabled={busy}
              onSelect={(id) => {
                void openConversation(id);
                setDraft('');
                inputRef.current?.focus();
              }}
            />
          )}
          {(messages.length > 0 || busy) && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={startNewChat}
            >
              <Icon name="plus" /> Новый чат
            </button>
          )}
        </div>
      )}
      <div
        className={styles.feed}
        role="log"
        aria-label="Сообщения чата"
        ref={feedRef}
      >
        {messages.length === 0 && status !== 'opening' && (
          <div className={styles.empty}>
            <div className={styles.welcomeIcon}><Icon name="compass" /></div>
            <h3>Куда сегодня?</h3>
            <p>Спросите, куда сходить, или выберите подсказку.</p>
            <div className={styles.suggestions}>
              {CHAT_SUGGESTIONS.map((message) => (
                <button
                  className={styles.suggestion}
                  key={message}
                  type="button"
                  disabled={!ready || busy}
                  onClick={() => submit(message)}
                >
                  <Icon name="spark" /> <span>{message}</span>
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {status === 'opening' && <p role="status">Открываем диалог…</p>}
        {status === 'loading' && (
          <div
            className={styles.typing}
            role="status"
            aria-label="Ассистент отвечает"
          >
            <span aria-hidden="true" />
            <span aria-hidden="true" />
            <span aria-hidden="true" />
          </div>
        )}
        {status === 'error' && (
          <div className={styles.errorBox}>
            <p className="error" role="alert">
              {error}
            </p>
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => void retry()}
            >
              Повторить
            </button>
          </div>
        )}
      </div>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          submit(draft);
        }}
      >
        <input
          ref={inputRef}
          aria-label="Сообщение"
          className="input"
          value={draft}
          maxLength={1000}
          placeholder="Напишите запрос"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          className="btn"
          type="submit"
          disabled={!ready || busy || !draft.trim()}
        >
          Отправить
        </button>
      </form>
    </div>
  );
}
