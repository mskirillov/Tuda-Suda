import type { ChatMessage, Place } from '@tuda-suda/contracts';
import { formatRating } from '@/lib/format';
import { useMapStore } from '@/stores/mapStore';
import styles from './chat.module.css';

export function MessageBubble({ message }: { message: ChatMessage }) {
  const selectedId = useMapStore((state) => state.selectedId);
  const mine = message.role === 'user';

  function showPlace(place: Place) {
    const { setPlaces, select, setCenter } = useMapStore.getState();
    setPlaces(message.places);
    select(place.id);
    setCenter({ lat: place.lat, lon: place.lon });
  }

  return (
    <article
      aria-label={mine ? 'Вы' : 'Ассистент'}
      className={`${styles.bubble} ${mine ? styles.mine : styles.assistant}`}
    >
      <p className={styles.text}>{message.content}</p>
      {message.places.length > 0 && (
        <ul className={styles.places} aria-label="Места из ответа">
          {message.places.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                aria-pressed={selectedId === place.id}
                onClick={() => showPlace(place)}
              >
                <span>{place.name}</span>
                <span className={styles.rating}>
                  {formatRating(place.rating)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}
