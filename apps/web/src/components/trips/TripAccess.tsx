'use client';

import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { Icon } from '@/components/Icon';
import { useAuthStore } from '@/stores/authStore';
import styles from './trips.module.css';

export function TripAccess({ children }: { children: ReactNode }) {
  const ready = useAuthStore((state) => state.ready);
  const user = useAuthStore((state) => state.user);

  return (
    <main className={`${styles.page} enter`}>
      {!ready ? (
        <p role="status">Проверяем вход…</p>
      ) : user ? (
        <Fragment key={user.id}>{children}</Fragment>
      ) : (
        <div className={styles.empty}>
          <div className={styles.heroIcon}><Icon name="trip" /></div>
          <h1>Мои поездки</h1>
          <p>Войдите, чтобы просматривать и создавать поездки.</p>
          <Link className="btn" href="/login">
            Войти
          </Link>
        </div>
      )}
    </main>
  );
}
