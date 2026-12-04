'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/Icon';
import { useGeolocation } from '@/hooks/useGeolocation';
import { YANDEX_MAPS_KEY } from '@/lib/config';
import { getCurrentTheme, subscribeToTheme } from '@/lib/theme';
import { useMapStore } from '@/stores/mapStore';
import { connectPlaceMarkers } from './placeMarkers';
import { loadYmaps, type YandexMapInstance } from './ymaps';
import styles from './YandexMap.module.css';

export function YandexMap({
  store = useMapStore,
}: {
  store?: typeof useMapStore;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<string | null>(
    YANDEX_MAPS_KEY
      ? 'Загружаем карту…'
      : 'Нет ключа NEXT_PUBLIC_YANDEX_MAPS_KEY',
  );
  const geolocationUnavailable = useGeolocation(
    status === null && store === useMapStore,
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!YANDEX_MAPS_KEY || !container) return;

    let cancelled = false;
    let map: YandexMapInstance | undefined;
    let disconnectMarkers: (() => void) | undefined;
    let disconnectTheme: (() => void) | undefined;

    void loadYmaps(YANDEX_MAPS_KEY)
      .then(
        ({
          YMap,
          YMapDefaultSchemeLayer,
          YMapDefaultFeaturesLayer,
          YMapMarker,
        }) => {
          if (cancelled) return;

          const { center, zoom } = store.getState();
          map = new YMap(container, {
            location: { center: [center.lon, center.lat], zoom },
            theme: getCurrentTheme(),
          });
          map.addChild(new YMapDefaultSchemeLayer());
          map.addChild(new YMapDefaultFeaturesLayer());
          disconnectMarkers = connectPlaceMarkers(map, YMapMarker, store);
          disconnectTheme = subscribeToTheme(() => map?.update({ theme: getCurrentTheme() }));
          setStatus(null);
        },
      )
      .catch(() => {
        if (cancelled) return;
        map?.destroy();
        map = undefined;
        setStatus('Не удалось загрузить карту');
      });

    return () => {
      cancelled = true;
      disconnectTheme?.();
      disconnectMarkers?.();
      map?.destroy();
    };
  }, [store]);

  return (
    <div className={styles.frame}>
      <div
        ref={containerRef}
        className={styles.canvas}
        role="region"
        aria-label="Карта мест"
      />
      {status && (
        <p className={styles.status} role="status">
          {status}
        </p>
      )}
      {geolocationUnavailable && (
        <p className={styles.hint} role="status">
          <Icon name="info" /> Геолокация недоступна. Укажите город в поиске.
        </p>
      )}
    </div>
  );
}
