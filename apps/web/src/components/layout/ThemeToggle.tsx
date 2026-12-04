'use client';

import { useSyncExternalStore } from 'react';
import { Icon } from '@/components/Icon';
import { getCurrentTheme, subscribeToTheme, THEME_STORAGE_KEY } from '@/lib/theme';
import styles from './ThemeToggle.module.css';

export function ThemeToggle() {
  const theme = useSyncExternalStore(subscribeToTheme, getCurrentTheme, () => null);
  const label =
    theme === null
      ? 'Сменить тему'
      : theme === 'dark'
        ? 'Включить светлую тему'
        : 'Включить тёмную тему';

  function toggle() {
    const next = getCurrentTheme() === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // The active document still uses the selected theme when storage is unavailable.
    }
  }

  return (
    <button className={styles.toggle} type="button" onClick={toggle} aria-label={label} title={label}>
      <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
    </button>
  );
}
