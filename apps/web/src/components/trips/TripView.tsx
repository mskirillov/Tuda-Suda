'use client';

import type { TripDates, TripDetails, UpdateTripPlaceBody } from '@tuda-suda/contracts';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Icon } from '@/components/Icon';
import { YandexMap } from '@/components/map/YandexMap';
import { PlaceCard } from '@/components/places/PlaceCard';
import { deleteTrip, getTrip, removePlaceFromTrip, updateTripDates, updateTripPlace } from '@/lib/api/trips';
import { formatDateTime } from '@/lib/format';
import { createMapStore } from '@/stores/mapStore';
import { TripCalendar } from './TripCalendar';
import { TripDatesEditor } from './TripDatesEditor';
import { TripMetadata } from './TripMetadata';
import styles from './trips.module.css';

export function TripView({ id }: { id: string }) {
  const router = useRouter();
  const [mapStore] = useState(createMapStore);
  const selectedId = mapStore((state) => state.selectedId);
  const [trip, setTrip] = useState<TripDetails>();
  const [error, setError] = useState<string>();
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void getTrip(id).then(
      (data) => {
        if (!active) return;
        mapStore.getState().setPlaces(data.places.map(({ place }) => place));
        setTrip(data);
      },
      (reason: unknown) => {
        if (active)
          setError(
            reason instanceof Error
              ? reason.message
              : 'Не удалось загрузить поездку',
          );
      },
    );
    return () => {
      active = false;
    };
  }, [id, mapStore]);

  const visits = trip?.places;
  useEffect(() => {
    const expiresAt = Math.min(...(visits ?? []).flatMap(({ place }) =>
      place.yandexSearchExpiresAt === undefined ? [] : [place.yandexSearchExpiresAt],
    ));
    if (!Number.isFinite(expiresAt)) return;
    const timer = setTimeout(() => {
      const now = Date.now();
      const active = (expiration?: number) => expiration === undefined || expiration > now;
      setTrip((current) => {
        if (!current) return current;
        const places = current.places.filter(({ place }) => active(place.yandexSearchExpiresAt));
        return { ...current, places, placesCount: places.length };
      });
      mapStore.setState((current) => {
        const places = current.places.filter(({ yandexSearchExpiresAt }) => active(yandexSearchExpiresAt));
        const selectedId = places.some(({ id }) => id === current.selectedId) ? current.selectedId : null;
        return { places, selectedId };
      });
    }, Math.max(0, expiresAt - Date.now()));
    return () => clearTimeout(timer);
  }, [mapStore, visits]);

  function selectPlace(placeId: string) {
    const map = mapStore.getState();
    const place = map.places.find((item) => item.id === placeId);
    if (!place) return;
    map.select(placeId);
    map.setCenter({ lat: place.lat, lon: place.lon });
  }

  async function removePlace(placeId: string) {
    if (!trip || pending) return;
    setPending(placeId);
    setError(undefined);
    try {
      await removePlaceFromTrip(id, placeId);
      const places = trip.places.filter(({ place }) => place.id !== placeId);
      const mapPlaces = places.map(({ place }) => place);
      mapStore.setState((state) => ({
        places: mapPlaces,
        selectedId: state.selectedId === placeId ? null : state.selectedId,
      }));
      setTrip({ ...trip, places, placesCount: places.length });
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Не удалось убрать место',
      );
    } finally {
      setPending(null);
    }
  }

  async function removeTrip() {
    if (!trip || pending || !window.confirm(`Удалить поездку «${trip.title}»?`))
      return;
    setError(undefined);
    setPending('trip');
    try {
      await deleteTrip(id);
      router.replace('/trips');
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Не удалось удалить поездку',
      );
      setPending(null);
    }
  }

  async function saveVisit(placeId: string, changes: UpdateTripPlaceBody) {
    setPending('calendar');
    try {
      await updateTripPlace(id, placeId, changes);
      setTrip((current) => current && {
        ...current,
        places: current.places.map((visit) =>
          visit.place.id === placeId ? { ...visit, ...changes } : visit,
        ),
      });
    } finally {
      setPending(null);
    }
  }

  async function saveTripDates(dates: TripDates) {
    setPending('dates');
    try {
      const saved = await updateTripDates(id, dates);
      setTrip((current) => current && { ...current, ...saved });
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <Link className={styles.back} href="/trips">
        <Icon name="trip" /> Мои поездки
      </Link>
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {trip ? (
        <>
          <header className={styles.hero}>
            <h1>{trip.title}</h1>
            <TripMetadata trip={trip} />
            <TripDatesEditor dates={trip} busy={pending !== null} onSave={saveTripDates} />
          </header>
          <div className={styles.tripLayout}>
            <section aria-labelledby="trip-places-title">
              <h2 id="trip-places-title">Места в поездке</h2>
              {trip.places.length === 0 ? (
                <p className="muted">В этой поездке пока нет мест.</p>
              ) : (
                <ul className={styles.list}>
                  {trip.places.map(({ place }) => (
                    <li key={place.id}>
                      <PlaceCard
                        place={place}
                        selected={selectedId === place.id}
                        onSelect={selectPlace}
                        actions={
                          <>
                            {place.yandexSearchExpiresAt !== undefined && (
                              <p className="muted">
                                В поездке до {formatDateTime(new Date(place.yandexSearchExpiresAt).toISOString())}
                              </p>
                            )}
                            <button
                            type="button"
                            className="btn-ghost"
                            aria-label={`Убрать «${place.name}» из поездки`}
                            disabled={pending !== null}
                            onClick={() => void removePlace(place.id)}
                          >
                            {pending === place.id ? 'Убираем…' : 'Убрать'}
                            </button>
                          </>
                        }
                      />
                    </li>
                  ))}
                </ul>
              )}
              <button
                type="button"
                className={`btn-ghost ${styles.danger}`}
                disabled={pending !== null}
                onClick={() => void removeTrip()}
              >
                {pending === 'trip' ? 'Удаляем…' : 'Удалить поездку'}
              </button>
            </section>
            <section className={styles.tripMap} aria-label="Карта поездки">
              <YandexMap store={mapStore} />
            </section>
          </div>
          {trip.places.length > 0 && (
            <TripCalendar trip={trip} busy={pending !== null} onSave={saveVisit} />
          )}
        </>
      ) : (
        !error && <p role="status">Загружаем поездку…</p>
      )}
    </>
  );
}
