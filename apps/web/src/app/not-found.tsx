import Link from 'next/link';
import styles from './error-pages.module.css';

export default function NotFound() {
  return (
    <main className={styles.screen}>
      <div className={styles.panel}>
        <h1>Такой страницы нет</h1>
        <p>Проверьте адрес или вернитесь к карте.</p>
        <Link className={styles.action} href="/">
          На карту
        </Link>
      </div>
    </main>
  );
}
