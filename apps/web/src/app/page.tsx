import { ChatPanel } from '@/components/chat/ChatPanel';
import { MobileSheet } from '@/components/layout/MobileSheet';
import { YandexMap } from '@/components/map/YandexMap';
import { PlaceList } from '@/components/places/PlaceList';
import styles from './page.module.css';

export default function HomePage() {
  return (
    <main className={styles.home} data-home>
      <section className={styles.map} aria-labelledby="map-title">
        <h2 id="map-title" className={styles.mapTitle}>Карта</h2>
        <YandexMap />
      </section>
      <MobileSheet chat={<ChatPanel />} places={<PlaceList />} />
    </main>
  );
}
