'use client';

import { useState, type ReactNode } from 'react';
import styles from './MobileSheet.module.css';

interface MobileSheetProps {
  chat: ReactNode;
  places: ReactNode;
}

export function MobileSheet({ chat, places }: MobileSheetProps) {
  const [active, setActive] = useState<'chat' | 'places'>('chat');
  const [expanded, setExpanded] = useState(false);

  return (
    <div id="home-sheet" className={styles.sheet} data-expanded={expanded}>
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="group" aria-label="Разделы панели">
          <button
            type="button"
            className="btn-ghost"
            aria-controls="home-chat"
            aria-pressed={active === 'chat'}
            onClick={() => setActive('chat')}
          >
            Чат
          </button>
          <button
            type="button"
            className="btn-ghost"
            aria-controls="home-places"
            aria-pressed={active === 'places'}
            onClick={() => setActive('places')}
          >
            Места
          </button>
        </div>
        <button
          type="button"
          className="btn-ghost"
          aria-controls="home-sheet"
          aria-expanded={expanded}
          aria-label={expanded ? 'Свернуть панель' : 'Развернуть панель'}
          onClick={() => setExpanded((value) => !value)}
        >
          <span aria-hidden="true">{expanded ? '▾' : '▴'}</span>
        </button>
      </div>

      <section
        id="home-chat"
        className={`${styles.section} ${styles.chat}`}
        aria-labelledby="chat-title"
        data-active={active === 'chat'}
      >
        <h2 id="chat-title" className={styles.title}>Чат</h2>
        {chat}
      </section>
      <section
        id="home-places"
        className={`${styles.section} ${styles.places}`}
        aria-labelledby="places-title"
        data-active={active === 'places'}
      >
        <h2 id="places-title" className={styles.title}>Места</h2>
        {places}
      </section>
    </div>
  );
}
