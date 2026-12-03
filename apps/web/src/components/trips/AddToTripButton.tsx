'use client';

import {
  CreateTripSchema,
  type CreateTripBody,
  type Trip,
} from '@tuda-suda/contracts';
import Link from 'next/link';
import { useId, useRef, useState, type SubmitEvent } from 'react';
import styles from '@/components/places/places.module.css';
import { addPlaceToTrip, createTrip, listTrips } from '@/lib/api/trips';
import { useAuthStore } from '@/stores/authStore';
import { TripDateFields } from './TripDateFields';

type Props = { placeId: string; yandexCacheRef?: string };
type Destination = { trip: Trip } | { create: CreateTripBody };
type Feedback = { kind: 'success' | 'error'; message: string };

export function AddToTripButton({ placeId, yandexCacheRef }: Props) {
  const ready = useAuthStore((state) => state.ready);
  const token = useAuthStore((state) => state.token);

  if (!ready) return null;
  if (!token) {
    return (
      <Link className="btn btn-ghost" href="/login">
        Войдите, чтобы сохранить
      </Link>
    );
  }

  return (
    <TripPicker key={token} placeId={placeId} yandexCacheRef={yandexCacheRef} />
  );
}

function TripPicker({ placeId, yandexCacheRef }: Props) {
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [title, setTitle] = useState('');
  const [pending, setPending] = useState<'load' | 'save' | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  async function loadTrips() {
    setPending('load');
    setTrips(null);
    setFeedback(null);
    try {
      setTrips(await listTrips());
    } catch (error) {
      setFeedback({
        kind: 'error',
        message:
          error instanceof Error
            ? error.message
            : 'Не удалось загрузить поездки',
      });
    } finally {
      setPending(null);
    }
  }

  function toggle() {
    if (pending) return;
    if (open) {
      setOpen(false);
      setFeedback(null);
      return;
    }
    setOpen(true);
    void loadTrips();
  }

  async function save(destination: Destination) {
    if (pending) return;
    const token = useAuthStore.getState().token;
    if (!token) return;

    trigger.current?.focus();
    setPending('save');
    setFeedback(null);
    let created: Trip | undefined;
    try {
      let trip: Trip;
      if ('trip' in destination) {
        trip = destination.trip;
      } else {
        const newTrip = await createTrip(destination.create);
        created = newTrip;
        if (useAuthStore.getState().token !== token) return;
        trip = newTrip;
        setTrips((current) => [newTrip, ...(current ?? [])]);
        setTitle('');
      }

      await addPlaceToTrip(trip.id, placeId, yandexCacheRef);
      setFeedback({
        kind: 'success',
        message: `Место добавлено в «${trip.title}»`,
      });
      setTitle('');
      setOpen(false);
    } catch (error) {
      setFeedback({
        kind: 'error',
        message: created
          ? `Поездка «${created.title}» создана. Выберите её в списке, чтобы повторить добавление места.`
          : error instanceof Error
            ? error.message
            : 'Не удалось сохранить место',
      });
    } finally {
      setPending(null);
    }
  }

  function handleCreate(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const parsed = CreateTripSchema.safeParse({
      title,
      startDate: values.get('startDate') || undefined,
      endDate: values.get('endDate') || undefined,
    });
    if (!parsed.success) {
      setFeedback({
        kind: 'error',
        message:
          parsed.error.issues[0]?.message ?? 'Проверьте название поездки',
      });
      return;
    }
    void save({ create: parsed.data });
  }

  return (
    <div className={styles.tripAction}>
      <button
        ref={trigger}
        className="btn btn-ghost"
        type="button"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        aria-disabled={pending !== null}
        onClick={toggle}
      >
        {pending === 'save' ? 'Сохраняем…' : 'В поездку'}
      </button>
      {open && (
        <div className={styles.tripPicker} id={panelId}>
          {pending === 'load' && (
            <p className="muted" role="status">
              Загружаем поездки…
            </p>
          )}
          {trips?.length === 0 && (
            <p className="muted">У вас пока нет поездок</p>
          )}
          {trips && trips.length > 0 && (
            <ul className={styles.tripOptions} aria-label="Ваши поездки">
              {trips.map((trip) => (
                <li key={trip.id}>
                  <button
                    className={`btn btn-ghost ${styles.tripOption}`}
                    type="button"
                    disabled={pending !== null}
                    onClick={() => void save({ trip })}
                  >
                    {trip.title}
                  </button>
                </li>
              ))}
            </ul>
          )}
          {trips === null && pending === null && (
            <button
              className="btn btn-ghost"
              type="button"
              onClick={() => void loadTrips()}
            >
              Повторить загрузку
            </button>
          )}
          <form className={styles.tripForm} onSubmit={handleCreate}>
            <input
              aria-label="Название новой поездки"
              className="input"
              placeholder="Название новой поездки"
              required
              maxLength={80}
              disabled={pending !== null}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TripDateFields disabled={pending !== null} />
            <button className="btn" type="submit" disabled={pending !== null}>
              Создать и добавить
            </button>
          </form>
        </div>
      )}
      {feedback && (
        <p
          className={feedback.kind === 'error' ? 'error' : 'muted'}
          role={feedback.kind === 'error' ? 'alert' : 'status'}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
