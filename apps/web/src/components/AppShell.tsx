import Link from 'next/link';
import { UserMenu } from '@/components/auth/UserMenu';
import styles from './AppShell.module.css';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          Туда<span>·</span>Сюда
        </Link>
        <Link href="/about" className={styles.about}>
          О проекте
        </Link>
        <UserMenu />
      </header>
      <div className={styles.content}>{children}</div>
      <footer className={styles.attribution}>
        Данные каталога{' '}
        <a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer"
        >
          © OpenStreetMap
        </a>
      </footer>
    </div>
  );
}
