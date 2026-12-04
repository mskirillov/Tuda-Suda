'use client';

import { useState, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import styles from './MobileSheet.module.css';

interface MobileSheetProps {
  chat: ReactNode;
  places: ReactNode;
}

const views = [
  { key: 'map', label: 'Карта', icon: 'map' },
  { key: 'chat', label: 'Чат', icon: 'chat' },
  { key: 'places', label: 'Места', icon: 'pin' },
] as const;

export function MobileSheet({ chat, places }: MobileSheetProps) {
  const [active, setActive] = useState<(typeof views)[number]['key']>('map');
  const [expanded, setExpanded] = useState(false);

  return (
    <>
      <div
        id="home-sheet"
        className={styles.sheet}
        data-open={active !== 'map'}
        data-expanded={expanded}
      >
        <button
          type="button"
          className={styles.resize}
          aria-controls="home-sheet"
          aria-expanded={expanded}
          aria-label={expanded ? 'Свернуть панель' : 'Развернуть панель'}
          onClick={() => setExpanded((value) => !value)}
        >
          <Icon name="chevron" />
        </button>
        <section
          id="home-chat"
          className={`${styles.section} ${styles.chat}`}
          aria-labelledby="chat-title"
          data-active={active === 'chat'}
        >
          <h2 id="chat-title" className={styles.title}><Icon name="spark" /> Чат</h2>
          {chat}
        </section>
        <section
          id="home-places"
          className={`${styles.section} ${styles.places}`}
          aria-labelledby="places-title"
          data-active={active === 'places'}
        >
          <h2 id="places-title" className={styles.title}><Icon name="pin" /> Места</h2>
          {places}
        </section>
      </div>
      <div className={styles.dock} role="group" aria-label="Режим просмотра">
        {views.map(({ key, label, icon }) => (
          <button
            key={key}
            type="button"
            aria-controls={`home-${key}`}
            aria-pressed={active === key}
            onClick={() => {
              setActive(key);
              if (key === 'map') setExpanded(false);
            }}
          >
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
    </>
  );
}
