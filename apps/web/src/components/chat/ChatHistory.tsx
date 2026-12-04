'use client';

import type { ConversationSummary } from '@tuda-suda/contracts';
import { useEffect, useId, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { listConversations } from '@/lib/api/chat';
import { formatDateTime } from '@/lib/format';
import { readGuestChatHistory } from '@/lib/guestChatHistory';
import styles from './chat.module.css';

type HistoryState =
  | { status: 'loading' }
  | { status: 'ready'; items: ConversationSummary[] }
  | { status: 'error'; message: string };

interface ChatHistoryProps {
  activeId: string | null;
  guest: boolean;
  disabled: boolean;
  onSelect: (id: string) => void;
}

export function ChatHistory({
  activeId,
  guest,
  disabled,
  onSelect,
}: ChatHistoryProps) {
  const [history, setHistory] = useState<HistoryState | null>(null);
  const controller = useRef<AbortController | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

  useEffect(() => () => controller.current?.abort(), []);

  function close() {
    controller.current?.abort();
    controller.current = null;
    setHistory(null);
  }

  async function load() {
    if (guest) {
      setHistory({ status: 'ready', items: readGuestChatHistory() });
      return;
    }
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setHistory({ status: 'loading' });
    try {
      const items = await listConversations(request.signal);
      if (!request.signal.aborted) setHistory({ status: 'ready', items });
    } catch (error) {
      if (!request.signal.aborted) {
        setHistory({
          status: 'error',
          message:
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить историю',
        });
      }
    }
  }

  return (
    <div
      onKeyDown={(event) => {
        if (event.key === 'Escape' && history) {
          event.stopPropagation();
          close();
          button.current?.focus();
        }
      }}
    >
      <button
        ref={button}
        type="button"
        className="btn btn-ghost"
        aria-expanded={history !== null}
        aria-controls={panelId}
        onClick={() => (history ? close() : void load())}
      >
        <Icon name="history" /> История
      </button>
      <section id={panelId} className={`${styles.historyMenu} enter`} hidden={!history}>
        {history?.status === 'loading' && (
          <p role="status">Загружаем историю…</p>
        )}
        {history?.status === 'error' && (
          <div className={styles.errorBox}>
            <p className="error" role="alert">
              {history.message}
            </p>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => void load()}
            >
              Повторить
            </button>
          </div>
        )}
        {history?.status === 'ready' &&
          (history.items.length === 0 ? (
            <p className="muted" role="status">
              Диалогов пока нет
            </p>
          ) : (
            <ul className={styles.historyList}>
              {history.items.map(({ id, title, updatedAt }) => (
                <li key={id}>
                  <button
                    type="button"
                    className={styles.historyItem}
                    aria-current={id === activeId ? 'true' : undefined}
                    disabled={disabled}
                    onClick={() => {
                      close();
                      onSelect(id);
                    }}
                  >
                    <span>{title}</span>
                    <time className="muted" dateTime={updatedAt}>
                      {formatDateTime(updatedAt)}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          ))}
      </section>
    </div>
  );
}
