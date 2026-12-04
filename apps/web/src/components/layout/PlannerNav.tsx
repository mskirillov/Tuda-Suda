'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/Icon';
import styles from '@/components/AppShell.module.css';

const links = [
  { href: '/map', label: 'Карта и чат', icon: 'map' },
  { href: '/trips', label: 'Поездки', icon: 'trip' },
  { href: '/about', label: 'О проекте', icon: 'info' },
] as const;

export function PlannerNav() {
  const path = usePathname();

  return (
    <nav className={styles.nav} aria-label="Разделы приложения">
      {links.map(({ href, label, icon }) => {
        const active = path === href || path.startsWith(`${href}/`);

        return (
          <Link key={href} href={href} aria-current={active ? 'page' : undefined}>
            <Icon name={icon} />
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
