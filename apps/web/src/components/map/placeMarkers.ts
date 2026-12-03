import type { LatLon, Place } from '@tuda-suda/contracts';
import { formatRating } from '@/lib/format';
import type { useMapStore } from '@/stores/mapStore';
import styles from './YandexMap.module.css';
import type { YandexMapInstance, YandexMapsApi } from './ymaps';

export function connectPlaceMarkers(
  map: YandexMapInstance,
  YMapMarker: YandexMapsApi['YMapMarker'],
  store: typeof useMapStore,
): () => void {
  let markers: { id: string; button: HTMLButtonElement; marker: object }[] = [];
  let userMarker: object | undefined;
  const { places, selectedId, select, userLocation } = store.getState();

  function renderPlaces(places: Place[]) {
    for (const { marker } of markers) map.removeChild(marker);

    markers = places.map((place) => {
      const button = document.createElement('button');
      const rating = formatRating(place.rating);
      const demo = place.ratingSource === 'service_demo';
      button.type = 'button';
      button.className = styles.marker;
      button.textContent = place.rating === null || demo ? '●' : rating;
      const label = `${place.name}, ${demo ? formatRating(place.rating, place.ratingSource) : rating}`;
      button.title = demo ? label : place.name;
      button.setAttribute('aria-label', label);
      button.addEventListener('click', (event) => {
        event.stopPropagation();
        select(place.id);
      });

      const marker = new YMapMarker(
        { coordinates: [place.lon, place.lat] },
        button,
      );
      map.addChild(marker);
      return { id: place.id, button, marker };
    });
  }

  function updateSelection(selectedId: string | null) {
    for (const { id, button } of markers) {
      button.setAttribute('aria-pressed', String(id === selectedId));
    }
  }

  function renderUserLocation(location: LatLon | null) {
    if (userMarker) map.removeChild(userMarker);
    userMarker = undefined;
    if (!location) return;

    const dot = document.createElement('span');
    dot.className = styles.userLocation;
    dot.setAttribute('role', 'img');
    dot.setAttribute('aria-label', 'Ваше местоположение');
    userMarker = new YMapMarker(
      { coordinates: [location.lon, location.lat] },
      dot,
    );
    map.addChild(userMarker);
  }

  renderPlaces(places);
  updateSelection(selectedId);
  renderUserLocation(userLocation);

  return store.subscribe((state, previous) => {
    if (state.places !== previous.places) renderPlaces(state.places);
    if (
      state.places !== previous.places ||
      state.selectedId !== previous.selectedId
    ) {
      updateSelection(state.selectedId);
    }
    if (state.userLocation !== previous.userLocation) {
      renderUserLocation(state.userLocation);
    }
    if (state.center !== previous.center || state.zoom !== previous.zoom) {
      map.setLocation({
        center: [state.center.lon, state.center.lat],
        zoom: state.zoom,
      });
    }
  });
}
