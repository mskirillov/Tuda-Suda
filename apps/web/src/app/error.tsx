'use client';

import { useRouter } from 'next/navigation';
import { startTransition, useEffect } from 'react';
import styles from './error-pages.module.css';

export default function PageError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();

  useEffect(() => {
    console.error(error);
  }, [error]);

  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <h1>Не удалось открыть страницу</h1>
        <button className={styles.action} type="button" onClick={retry}>
          Попробовать снова
        </button>
      </div>
    </main>
  );
}
