import {
  CATEGORY_LABELS,
  type ChatMessage,
  type Place,
} from '@tuda-suda/contracts';
import { formatCheck, formatPlaceRating } from '@/lib/format';
import { useMapStore } from '@/stores/mapStore';
import { AddToTripButton } from '../trips/AddToTripButton';
import { YandexReviews } from './YandexReviews';
import styles from './chat.module.css';

export function MessageBubble({ message }: { message: ChatMessage }) {
  const selectedId = useMapStore((state) => state.selectedId);
  const mine = message.role === 'user';
  const places = message.places;
  const hasCatalogCards =
    !mine &&
    places.length > 0 &&
    places.every((place) => place.yandexSearchExpiresAt === undefined);
  const text = hasCatalogCards ? 'Вот что нашлось в каталоге.' : message.content;

  function showPlace(place: Place) {
    const { setPlaces, select, setCenter } = useMapStore.getState();
    setPlaces(places);
    select(place.id);
    setCenter({ lat: place.lat, lon: place.lon });
  }

  return (
    <article
      aria-label={mine ? 'Вы' : 'Ассистент'}
      className={`${styles.bubble} ${mine ? styles.mine : styles.assistant}`}
    >
      <p className={styles.text}>{text}</p>
      {places.length > 0 && (
        <ul className={styles.places} aria-label="Места из ответа">
          {places.map((place) => {
            const check = formatCheck(place.avgCheck);
            const address = place.address.trim() || place.city;
            const description = place.description?.trim();
            const live = place.yandexSearchExpiresAt !== undefined;

            return (
              <li key={place.id}>
                <button
                  type="button"
                  aria-pressed={selectedId === place.id}
                  onClick={() => showPlace(place)}
                >
                  <span className={styles.placeHeading}>
                    <strong>{place.name}</strong>
                    <span className={styles.rating}>
                      {formatPlaceRating(place)}
                    </span>
                  </span>
                  <span className={styles.placeMeta}>
                    {CATEGORY_LABELS[place.category]}
                    {check && ` · ${check}`}
                  </span>
                  {address && (
                    <span className={styles.placeMeta}>{address}</span>
                  )}
                  {description && (
                    <span
                      className={styles.placeDescription}
                      data-live={live || undefined}
                    >
                      {description}
                    </span>
                  )}
                </button>
                {live && place.yandexOrganizationId && (
                  <a
                    className={styles.yandexLink}
                    href={`https://yandex.ru/maps/org/${place.yandexOrganizationId}/`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Открыть в Яндекс Картах
                  </a>
                )}
                {place.yandexOrganizationId && (
                  <YandexReviews
                    organizationId={place.yandexOrganizationId}
                    placeName={place.name}
                    address={place.address}
                  />
                )}
                {live && place.yandexCacheRef && (
                  <AddToTripButton
                    placeId={place.id}
                    yandexCacheRef={place.yandexCacheRef}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}
