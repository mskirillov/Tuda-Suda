'use client';

import { useEffect, useRef, useState, type SubmitEvent } from 'react';
import {
  isWorkplaceQuery,
  type SearchPlacesParams,
  type SemanticSearchParams,
} from '@tuda-suda/contracts';
import { Filters } from '@/components/filters/Filters';
import { Icon } from '@/components/Icon';
import { AddToTripButton } from '@/components/trips/AddToTripButton';
import { geocode } from '@/lib/api/geo';
import { searchPlaces, semanticSearch } from '@/lib/api/places';
import { useMapStore } from '@/stores/mapStore';
import { PlaceCard } from './PlaceCard';
import styles from './places.module.css';

const DEFAULT_CITY = 'Екатеринбург';
const PLACES_LIMIT = 100;
const FILTERS_LIMIT = 30;
const SEMANTIC_LIMIT = 10;

const EMPTY_RESULT = {
  city: 'Мест пока нет. Попробуйте выбрать другой город.',
  filters: 'Ничего не нашли. Попробуйте ослабить фильтры.',
  semantic: 'Ничего похожего не нашли. Попробуйте другое описание.',
  workplace:
    'В каталоге нет мест с подтверждёнными условиями для работы по этому запросу.',
};

export function PlaceList() {
  const places = useMapStore((state) => state.places);
  const selectedId = useMapStore((state) => state.selectedId);
  const setPlaces = useMapStore((state) => state.setPlaces);
  const select = useMapStore((state) => state.select);
  const setCenter = useMapStore((state) => state.setCenter);
  const [city, setCity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resultMode, setResultMode] =
    useState<keyof typeof EMPTY_RESULT>('city');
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

  function handleCitySubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const query = city.trim();
    if (query.length < 2) {
      setError('Введите название города (минимум 2 символа)');
      return;
    }

    void runPlaceSearch({ city: query, limit: PLACES_LIMIT });
  }

  function handleSemanticSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = new FormData(event.currentTarget).get('description');
    const query = typeof value === 'string' ? value.trim() : '';
    if (query.length < 2) {
      setError('Опишите, какое место ищете (минимум 2 символа)');
      return;
    }

    void runPlaceSearch({
      q: query,
      city: city.trim() || undefined,
      limit: SEMANTIC_LIMIT,
    });
  }

  async function runPlaceSearch(
    params: SearchPlacesParams | SemanticSearchParams,
  ) {
    const byMeaning = 'q' in params;
    const searchCity = byMeaning ? undefined : params.city;
    const version = ++requestVersion.current;
    setLoading(true);
    setError(null);

    try {
      const point = searchCity ? await geocode(searchCity) : undefined;
      if (version !== requestVersion.current) return;

      const results = byMeaning
        ? await semanticSearch(params)
        : await searchPlaces(params);
      if (version !== requestVersion.current) return;

      if (byMeaning) {
        setResultMode(isWorkplaceQuery(params.q) ? 'workplace' : 'semantic');
      } else {
        setResultMode(searchCity ? 'city' : 'filters');
      }
      setPlaces(results);
      if (results.length === 0 && point) {
        setCenter({ lat: point.lat, lon: point.lon }, 12);
      }
    } catch (reason: unknown) {
      if (version === requestVersion.current) {
        const fallback = searchCity
          ? 'Не удалось найти город'
          : 'Не удалось найти места';
        setError(reason instanceof Error ? reason.message : fallback);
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
      <form className={styles.cityForm} onSubmit={handleCitySubmit}>
        <label htmlFor="places-city"><Icon name="pin" /> Город</label>
        <input
          id="places-city"
          className="input"
          maxLength={200}
          onChange={(event) => setCity(event.target.value)}
          placeholder="Например, Казань"
          required
          value={city}
        />
        <button className="btn" type="submit" disabled={loading}>
          <Icon name="search" /> Найти
        </button>
      </form>
      <form className={styles.cityForm} onSubmit={handleSemanticSubmit}>
        <label htmlFor="places-meaning"><Icon name="spark" /> Поиск по смыслу</label>
        <input
          id="places-meaning"
          className="input"
          name="description"
          maxLength={300}
          minLength={2}
          placeholder="Тихое кафе"
          required
        />
        <button className="btn" type="submit" disabled={loading}>
          По смыслу
        </button>
      </form>
      <Filters
        loading={loading}
        onApply={(filters) => {
          const { center } = useMapStore.getState();
          void runPlaceSearch({
            ...filters,
            lat: center.lat,
            lon: center.lon,
            limit: FILTERS_LIMIT,
          });
        }}
      />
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
          {EMPTY_RESULT[resultMode]}
        </p>
      )}
      {places.length > 0 && (
        <div className={styles.results}>В списке <span>{places.length}</span></div>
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
                actions={
                  place.id === selectedId &&
                  (place.yandexSearchExpiresAt === undefined || place.yandexCacheRef) ? (
                    <AddToTripButton placeId={place.id} yandexCacheRef={place.yandexCacheRef} />
                  ) : undefined
                }
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
