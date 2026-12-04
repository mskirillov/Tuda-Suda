'use client';

import Link from 'next/link';
import { useEffect, useRef } from 'react';
import { Icon } from '@/components/Icon';
import { useAuthStore } from '@/stores/authStore';
import styles from './auth.module.css';

export function UserMenu() {
  const ready = useAuthStore((state) => state.ready);
  const user = useAuthStore((state) => state.user);
  const restoreSession = useAuthStore((state) => state.restoreSession);
  const signOut = useAuthStore((state) => state.signOut);
  const summaryRef = useRef<HTMLElement>(null);

  useEffect(() => {
    void restoreSession();
  }, [restoreSession]);

  if (!ready) return null;

  if (!user) {
    return (
      <Link className={styles.menuAction} href="/login">
        <Icon name="person" />
        Войти
      </Link>
    );
  }

  return (
    <details
      className={styles.menu}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          event.currentTarget.open = false;
        }
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && event.currentTarget.open) {
          event.currentTarget.open = false;
          summaryRef.current?.focus();
        }
      }}
    >
      <summary ref={summaryRef} className={styles.menuAction}>
        <span className={styles.avatar} aria-hidden="true">
          {Array.from(user.name.trim())[0]?.toLocaleUpperCase('ru') || '·'}
        </span>
        <span className={styles.userName}>{user.name}</span>
        <Icon name="chevron" />
      </summary>
      <div className={`${styles.dropdown} enter`}>
        <button className="btn-ghost" type="button" onClick={signOut}>Выйти</button>
      </div>
    </details>
  );
}
