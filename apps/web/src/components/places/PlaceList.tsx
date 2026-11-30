'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { geocode } from '@/lib/api/geo';
import { searchPlaces } from '@/lib/api/places';
import { useMapStore } from '@/stores/mapStore';
import { PlaceCard } from './PlaceCard';
import styles from './places.module.css';

const DEFAULT_CITY = 'Екатеринбург';
const PLACES_LIMIT = 20;

export function PlaceList() {
  const places = useMapStore((state) => state.places);
  const selectedId = useMapStore((state) => state.selectedId);
  const setPlaces = useMapStore((state) => state.setPlaces);
  const select = useMapStore((state) => state.select);
  const setCenter = useMapStore((state) => state.setCenter);
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestVersion = useRef(0);
  const items = useRef(new Map<string, HTMLLIElement>());

  useEffect(() => {
    const version = ++requestVersion.current;

    void searchPlaces({ city: DEFAULT_CITY, limit: PLACES_LIMIT })
      .then((results) => {
        if (version === requestVersion.current) setPlaces(results);
      })
      .catch((reason: unknown) => {
        if (version === requestVersion.current) {
          setError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось загрузить места',
          );
        }
      })
      .finally(() => {
        if (version === requestVersion.current) setLoading(false);
      });

    return () => {
      requestVersion.current += 1;
    };
  }, [setPlaces]);

  useEffect(() => {
    if (selectedId) {
      items.current
        .get(selectedId)
        ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }, [selectedId]);

  async function handleCitySubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = city.trim();
    if (query.length < 2) {
      setError('Введите название города (минимум 2 символа)');
      return;
    }

    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);

    try {
      const point = await geocode(query);
      if (version !== requestVersion.current) return;

      const results = await searchPlaces({ city: query, limit: PLACES_LIMIT });
      if (version !== requestVersion.current) return;

      setPlaces(results);
      if (results.length === 0) {
        setCenter({ lat: point.lat, lon: point.lon }, 12);
      }
    } catch (reason: unknown) {
      if (version === requestVersion.current) {
        setError(
          reason instanceof Error ? reason.message : 'Не удалось найти город',
        );
      }
    } finally {
      if (version === requestVersion.current) setLoading(false);
    }
  }

  function handleSelect(id: string) {
    select(id);
    const place = places.find((item) => item.id === id);
    if (place) setCenter({ lat: place.lat, lon: place.lon });
  }

  return (
    <div className={styles.list}>
      <form
        className={styles.cityForm}
        onSubmit={(event) => void handleCitySubmit(event)}
      >
        <input
          aria-label="Город"
          className="input"
          maxLength={200}
          onChange={(event) => setCity(event.target.value)}
          placeholder="Город, например Москва"
          required
          value={city}
        />
        <button className="btn" type="submit" disabled={loading}>
          Найти
        </button>
      </form>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {loading && (
        <p className="muted" role="status">
          Ищем места…
        </p>
      )}
      {!loading && !error && places.length === 0 && (
        <p className="muted" role="status">
          Мест пока нет. Попробуйте выбрать другой город.
        </p>
      )}
      {places.length > 0 && (
        <ul className={styles.items} aria-label="Найденные места">
          {places.map((place) => (
            <li
              key={place.id}
              ref={(element) => {
                if (element) items.current.set(place.id, element);
                else items.current.delete(place.id);
              }}
            >
              <PlaceCard
                place={place}
                selected={place.id === selectedId}
                onSelect={handleSelect}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
