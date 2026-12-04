import { Icon } from '@/components/Icon';
import { ChatPanel } from '@/components/chat/ChatPanel';
import { MobileSheet } from '@/components/layout/MobileSheet';
import { YandexMap } from '@/components/map/YandexMap';
import { PlaceList } from '@/components/places/PlaceList';
import styles from './page.module.css';

export default function MapPage() {
  return (
    <main className={styles.home} data-home>
      <section id="home-map" className={styles.map} aria-labelledby="map-title">
        <h1 id="map-title" className={styles.mapTitle}><Icon name="map" /> Карта</h1>
        <YandexMap />
      </section>
      <MobileSheet chat={<ChatPanel />} places={<PlaceList />} />
    </main>
  );
}
