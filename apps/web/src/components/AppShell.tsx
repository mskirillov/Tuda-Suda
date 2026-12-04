import Link from 'next/link';
import { UserMenu } from '@/components/auth/UserMenu';
import { Icon } from '@/components/Icon';
import { PlannerNav } from '@/components/layout/PlannerNav';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import styles from './AppShell.module.css';

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/" className={styles.logo}>
          <span className={styles.brandIcon}><Icon name="compass" /></span>
          <span>Туда<b>·</b>Сюда</span>
        </Link>
        <PlannerNav />
        <div className={styles.account}>
          <ThemeToggle />
          <UserMenu />
        </div>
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
