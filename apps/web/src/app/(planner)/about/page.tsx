import type { Metadata } from 'next';
import Link from 'next/link';
import { Icon } from '@/components/Icon';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'О проекте — Туда·Сюда',
  description: 'Как устроен планировщик поездок «Туда·Сюда» и что он умеет.',
};

const stack = [
  ['Next.js, React и Zustand', 'Интерфейс чата, карты и поездок.'],
  ['NestJS, Prisma и PostgreSQL', 'API, аккаунты, каталог и сохранённые поездки.'],
  ['Яндекс Карты и Redis', 'Карта, поиск организаций и временный кеш результатов.'],
  ['LLM и MCP', 'Модель вызывает инструменты поиска и получает карточки мест.'],
  ['pgvector и эмбеддинги', 'Поиск по смыслу в индексированных описаниях каталога.'],
  ['Docker Compose и Caddy', 'Запуск сервисов на VPS и доступ по HTTPS.'],
];

export default function AboutPage() {
  return (
    <main className={`${styles.page} enter`}>
      <header className={styles.intro}>
        <h1>О проекте «Туда·Сюда»</h1>
        <p>Планировщик поездок с ИИ-чатом, картой и расписанием визитов.</p>
        <Link className={styles.action} href="/map"><Icon name="map" /> Открыть карту и чат</Link>
      </header>

      <section className={styles.section} aria-labelledby="about-features">
        <h2 id="about-features">Что можно сделать</h2>
        <ul className={styles.features}>
          <li><Icon name="chat" /> Спросить в чате, куда сходить, и открыть найденное место на карте.</li>
          <li><Icon name="trip" /> Сохранить место в поездку и назначить день и время визита.</li>
          <li><Icon name="map" /> Скачать план в PDF или перенести события в календарь.</li>
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="about-stack">
        <h2 id="about-stack">Как устроен проект</h2>
        <dl className={styles.stack}>
          {stack.map(([technology, purpose]) => (
            <div key={technology}>
              <dt>{technology}</dt>
              <dd>{purpose}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.section} aria-labelledby="about-team">
        <h2 id="about-team">Команда</h2>
        <div className={styles.team}>
          <p><strong>Александр</strong> — RAG, индексация каталога, карта и расписание.</p>
          <p><strong>Михаил</strong> — ИИ-чат, MCP, интеграция поиска Яндекса и история диалогов.</p>
        </div>
      </section>
    </main>
  );
}
