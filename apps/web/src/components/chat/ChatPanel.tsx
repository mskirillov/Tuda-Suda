'use client';

import { useEffect, useRef, useState } from 'react';
import { useChatStore } from '@/stores/chatStore';
import { MessageBubble } from './MessageBubble';
import styles from './chat.module.css';

const SUGGESTIONS = [
  'Топ баров в Екатеринбурге',
  'Хочу грузинскую кухню до 2000 ₽',
  'Что посмотреть рядом со мной?',
  'Куда сходить с ребёнком?',
];

export function ChatPanel() {
  const messages = useChatStore((state) => state.messages);
  const status = useChatStore((state) => state.status);
  const error = useChatStore((state) => state.error);
  const send = useChatStore((state) => state.send);
  const retry = useChatStore((state) => state.retry);
  const reset = useChatStore((state) => state.reset);
  const [draft, setDraft] = useState('');
  const feedRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const loading = status === 'loading';

  useEffect(() => {
    const feed = feedRef.current;
    if (feed) feed.scrollTop = feed.scrollHeight;
  }, [messages.length, status]);

  function submit(text: string) {
    if (loading || !text.trim()) return;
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
      {messages.length > 0 && (
        <div className={styles.toolbar}>
          <button
            className="btn btn-ghost"
            type="button"
            onClick={startNewChat}
          >
            Новый чат
          </button>
        </div>
      )}
      <div
        className={styles.feed}
        role="log"
        aria-label="Сообщения чата"
        ref={feedRef}
      >
        {messages.length === 0 && (
          <div className={styles.empty}>
            <p>Спросите, куда сходить, или выберите подсказку.</p>
            <div className={styles.suggestions}>
              {SUGGESTIONS.map((suggestion) => (
                <button
                  className={styles.suggestion}
                  key={suggestion}
                  type="button"
                  onClick={() => submit(suggestion)}
                >
                  {suggestion}
                </button>
              ))}
            </div>
          </div>
        )}
        {messages.map((message) => (
          <MessageBubble key={message.id} message={message} />
        ))}
        {loading && (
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
          placeholder="Например: тихое кафе с десертами"
          onChange={(event) => setDraft(event.target.value)}
        />
        <button
          className="btn"
          type="submit"
          disabled={loading || !draft.trim()}
        >
          Отправить
        </button>
      </form>
    </div>
  );
}
