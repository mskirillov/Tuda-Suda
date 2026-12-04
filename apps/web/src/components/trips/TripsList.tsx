'use client';

import { CreateTripSchema, type Trip } from '@tuda-suda/contracts';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { Icon } from '@/components/Icon';
import { createTrip, listTrips } from '@/lib/api/trips';
import { TripMetadata } from './TripMetadata';
import styles from './trips.module.css';

export function TripsList() {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [loadError, setLoadError] = useState<string>();
  const [attempt, setAttempt] = useState(0);
  const [formError, setFormError] = useState<string>();
  const [startDate, setStartDate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void listTrips().then(
      (items) => {
        if (active) setTrips(items);
      },
      (error: unknown) => {
        if (active)
          setLoadError(
            error instanceof Error
              ? error.message
              : 'Не удалось загрузить поездки',
          );
      },
    );
    return () => {
      active = false;
    };
  }, [attempt]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !trips) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const result = CreateTripSchema.safeParse({
      title: values.get('title'),
      city: values.get('city') || undefined,
      startDate: values.get('startDate') || undefined,
      endDate: values.get('endDate') || undefined,
    });
    if (!result.success) {
      setFormError(
        result.error.issues[0]?.message ?? 'Проверьте данные поездки',
      );
      return;
    }

    setFormError(undefined);
    setSaving(true);
    try {
      const trip = await createTrip(result.data);
      setTrips((items) => [trip, ...(items ?? [])]);
      form.reset();
      setStartDate('');
    } catch (error) {
      setFormError(
        error instanceof Error ? error.message : 'Не удалось создать поездку',
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <header className={styles.hero}>
        <span className={styles.heroIcon}><Icon name="trip" /></span>
        <h1>Мои поездки</h1>
      </header>
      <form
        className={`card ${styles.create}`}
        onSubmit={(event) => void submit(event)}
      >
        <label>
          Название
          <input
            className="input"
            name="title"
            placeholder="Например, выходные в Казани"
            maxLength={80}
            required
          />
        </label>
        <label>
          Город
          <input className="input" name="city" maxLength={80} />
        </label>
        <label>
          Дата начала
          <input
            className="input"
            name="startDate"
            type="date"
            value={startDate}
            onChange={(event) => setStartDate(event.target.value)}
          />
        </label>
        <label>
          Дата окончания
          <input
            className="input"
            name="endDate"
            type="date"
            min={startDate || undefined}
          />
        </label>
        <button className="btn" type="submit" disabled={!trips || saving}>
          <Icon name="plus" /> {saving ? 'Создаём…' : 'Создать поездку'}
        </button>
        {formError && (
          <p className="error" role="alert">
            {formError}
          </p>
        )}
      </form>

      {loadError ? (
        <>
          <p className="error" role="alert">
            {loadError}
          </p>
          <button
            className="btn-ghost"
            type="button"
            onClick={() => {
              setLoadError(undefined);
              setAttempt((value) => value + 1);
            }}
          >
            Повторить
          </button>
        </>
      ) : !trips ? (
        <p role="status">Загружаем поездки…</p>
      ) : trips.length === 0 ? (
        <div className={styles.empty}>
          <p>У вас пока нет поездок.</p>
          <Link className="btn-ghost" href="/map"><Icon name="map" /> Найти места</Link>
        </div>
      ) : (
        <ul className={`${styles.list} ${styles.catalog}`}>
          {trips.map((trip) => (
            <li key={trip.id} className="card">
              <Link
                className={styles.tripLink}
                href={`/trips/${encodeURIComponent(trip.id)}`}
              >
                <Icon name="trip" /> <span>{trip.title}</span>
              </Link>
              <TripMetadata trip={trip} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
