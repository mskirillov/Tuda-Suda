import { ChatPanel } from '@/components/chat/ChatPanel';
import { Filters } from '@/components/filters/Filters';
import { YandexMap } from '@/components/map/YandexMap';
import { PlaceList } from '@/components/places/PlaceList';
import styles from './page.module.css';

export default function HomePage() {
  return (
    <main className={styles.home}>
      <section className={styles.chat} aria-labelledby="chat-title">
        <h2 id="chat-title">Чат</h2>
        <ChatPanel />
      </section>
      <section className={styles.map} aria-labelledby="map-title">
        <h2 id="map-title">Карта</h2>
        <YandexMap />
      </section>
      <section className={styles.places} aria-labelledby="places-title">
        <h2 id="places-title">Места</h2>
        <Filters />
        <PlaceList />
      </section>
    </main>
  );
}
