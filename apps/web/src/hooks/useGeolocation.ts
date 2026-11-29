'use client';

import { useEffect, useState } from 'react';
import { useMapStore } from '@/stores/mapStore';

export function useGeolocation(enabled: boolean) {
  const [failed, setFailed] = useState(false);
  const geolocation = enabled ? navigator.geolocation : undefined;

  useEffect(() => {
    if (!geolocation || useMapStore.getState().userLocation) return;

    let cancelled = false;
    const initialCenter = useMapStore.getState().center;
    geolocation.getCurrentPosition(
      ({ coords }) => {
        if (cancelled) return;

        const location = { lat: coords.latitude, lon: coords.longitude };
        const store = useMapStore.getState();
        store.setUserLocation(location);
        if (store.places.length === 0 && store.center === initialCenter) {
          store.setCenter(location, 13);
        }
      },
      () => {
        if (!cancelled) setFailed(true);
      },
      { enableHighAccuracy: false, timeout: 8_000, maximumAge: 600_000 },
    );

    return () => {
      cancelled = true;
    };
  }, [geolocation]);

  return enabled && (!geolocation || failed);
}
