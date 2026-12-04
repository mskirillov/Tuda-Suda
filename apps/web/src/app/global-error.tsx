'use client';

import { themeInitScript } from '@/lib/theme';
import styles from './error-pages.module.css';

export default function GlobalError() {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={styles.standalone}>
        <title>Сайт временно недоступен — Туда·Сюда</title>
        <main className={styles.screen}>
          <div className={styles.panel}>
            <h1>Сайт временно недоступен</h1>
            <button
              className={styles.action}
              type="button"
              onClick={() => window.location.reload()}
            >
              Попробовать снова
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
