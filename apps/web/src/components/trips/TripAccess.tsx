'use client';

import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { useAuthStore } from '@/stores/authStore';
import styles from './trips.module.css';

export function TripAccess({ children }: { children: ReactNode }) {
  const ready = useAuthStore((state) => state.ready);
  const user = useAuthStore((state) => state.user);

  return (
    <main className={styles.page}>
      {!ready ? (
        <p role="status">Проверяем вход…</p>
      ) : user ? (
        <Fragment key={user.id}>{children}</Fragment>
      ) : (
        <>
          <h1>Мои поездки</h1>
          <p>Войдите, чтобы просматривать и создавать поездки.</p>
          <Link className={styles.actionLink} href="/login">
            Войти
          </Link>
        </>
      )}
    </main>
  );
}
