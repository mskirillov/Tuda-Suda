import Link from 'next/link';
import { AppShell } from '@/components/AppShell';
import { Icon } from '@/components/Icon';
import styles from './error-pages.module.css';

export default function NotFound() {
  return (
    <AppShell>
      <main className={styles.screen}>
        <div className={`${styles.panel} enter`}>
          <span className={styles.mark}><Icon name="compass" /></span>
          <h1>Такой страницы нет</h1>
          <p>Проверьте адрес или вернитесь к карте.</p>
          <Link className={styles.action} href="/map">
            На карту
          </Link>
        </div>
      </main>
    </AppShell>
  );
}
