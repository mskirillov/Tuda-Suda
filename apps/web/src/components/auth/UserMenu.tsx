'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useAuthStore } from '@/stores/authStore';
import styles from './auth.module.css';

export function UserMenu() {
  const ready = useAuthStore((state) => state.ready);
  const user = useAuthStore((state) => state.user);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const signOut = useAuthStore((state) => state.signOut);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  if (!ready) return null;

  return (
    <div className={styles.menu} aria-label="Аккаунт">
      {user ? (
        <>
          <span className={styles.userName} title={user.name}>
            {user.name}
          </span>
          <Link className={styles.menuAction} href="/trips">
            Поездки
          </Link>
          <button className={styles.menuAction} type="button" onClick={signOut}>
            Выйти
          </button>
        </>
      ) : (
        <Link className={styles.menuAction} href="/login">
          Войти
        </Link>
      )}
    </div>
  );
}
