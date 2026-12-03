'use client';

import {
  VISIT_BEFORE_TRIP_START,
  type TripDetails,
  type TripPlace,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { useState, type FormEvent } from 'react';
import { downloadTripIcs } from '@/lib/api/trips';
import { downloadTripPdf } from '@/lib/tripPdf';
import styles from './trips.module.css';

const dayFormat = new Intl.DateTimeFormat('ru-RU', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

function toLocalInput(iso: string | null): string {
  if (iso === null) return '';
  const date = new Date(iso);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function withLocalOffset(value: string): string {
  const date = new Date(value);
  const offset = -date.getTimezoneOffset();
  const sign = offset < 0 ? '-' : '+';
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  return `${toLocalInput(date.toISOString())}:00${sign}${hours}:${minutes}`;
}

interface TripCalendarProps {
  trip: TripDetails;
  busy: boolean;
  onSave: (placeId: string, changes: UpdateTripPlaceBody) => Promise<void>;
}

interface VisitFormProps {
  visit: TripPlace;
  startDate: TripDetails['startDate'];
  busy: boolean;
  onSave: TripCalendarProps['onSave'];
}

function VisitForm({ visit, startDate, busy, onSave }: VisitFormProps) {
  const originalDate = toLocalInput(visit.plannedAt);
  const originalNote = visit.note ?? '';
  const [date, setDate] = useState(originalDate);
  const [note, setNote] = useState(originalNote);
  const [error, setError] = useState<string>();
  const changed = date !== originalDate || note !== originalNote;
  const minDate = startDate ? `${startDate}T00:00` : undefined;
  const unchangedEarlierDate = date !== '' && date === originalDate && minDate && date < minDate;

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !changed) return;
    setError(undefined);
    try {
      const changes: UpdateTripPlaceBody = {};
      if (date !== originalDate) changes.plannedAt = date ? withLocalOffset(date) : null;
      if (note !== originalNote) changes.note = note.trim() ? note : null;
      await onSave(visit.place.id, changes);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не удалось сохранить визит');
    }
  }

  return (
    <form className={styles.visitForm} onSubmit={(event) => void save(event)}>
      <strong>{visit.place.name}</strong>
      <label>
        Дата и время
        <input
          className="input"
          type="datetime-local"
          min={unchangedEarlierDate ? undefined : minDate}
          value={date}
          disabled={busy}
          onChange={(event) => {
            setDate(event.target.value);
            setError(undefined);
          }}
          onInvalid={(event) => {
            if (event.currentTarget.validity.rangeUnderflow) setError(VISIT_BEFORE_TRIP_START);
          }}
        />
      </label>
      <label>
        Заметка
        <textarea
          className="input"
          rows={2}
          maxLength={300}
          value={note}
          disabled={busy}
          onChange={(event) => setNote(event.target.value)}
        />
      </label>
      {date && (
        <button type="button" className="btn-ghost" disabled={busy} onClick={() => {
          setDate('');
          setError(undefined);
        }}>
          Убрать дату
        </button>
      )}
      <button type="submit" className="btn" disabled={busy || !changed}>Сохранить</button>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
  );
}

export function TripCalendar({ trip, busy, onSave }: TripCalendarProps) {
  const [downloading, setDownloading] = useState<'ics' | 'pdf' | null>(null);
  const [downloadError, setDownloadError] = useState<string>();
  const planned = trip.places.flatMap((visit) =>
    visit.plannedAt === null ? [] : [{ visit, time: Date.parse(visit.plannedAt) }],
  ).sort((a, b) => a.time - b.time);
  const unplanned = trip.places.filter(({ plannedAt }) => plannedAt === null);
  const days = new Map<string, TripPlace[]>();
  for (const { visit, time } of planned) {
    const day = dayFormat.format(time);
    const visits = days.get(day);
    if (visits) visits.push(visit);
    else days.set(day, [visit]);
  }

  const groups = [...days, ...(unplanned.length ? [['Без даты', unplanned] as const] : [])];
  const exportGroups = groups
    .map(([day, visits]) => [day, visits.filter(({ place }) => place.yandexSearchExpiresAt === undefined)] as const)
    .filter(([, visits]) => visits.length > 0);
  const exportableVisits = exportGroups.some(([, visits]) => visits.some(({ plannedAt }) => plannedAt !== null));

  async function download(format: 'ics' | 'pdf') {
    setDownloadError(undefined);
    setDownloading(format);
    try {
      if (format === 'pdf') await downloadTripPdf(trip, exportGroups);
      else await downloadTripIcs(trip.id);
    } catch (reason) {
      setDownloadError(reason instanceof Error ? reason.message : 'Не удалось скачать файл поездки');
    } finally {
      setDownloading(null);
    }
  }

  return (
    <section className={styles.calendar} aria-labelledby="trip-calendar-title">
      <div className={styles.calendarHeader}>
        <h2 id="trip-calendar-title">План по дням</h2>
        <div className={styles.calendarActions}>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy || downloading !== null || exportGroups.length === 0}
            onClick={() => void download('pdf')}
          >
            {downloading === 'pdf' ? 'Готовим PDF…' : 'Скачать PDF'}
          </button>
          <button
            type="button"
            className="btn-ghost"
            disabled={busy || downloading !== null || !exportableVisits}
            onClick={() => void download('ics')}
          >
            {downloading === 'ics' ? 'Скачиваем…' : 'Скачать в календарь (.ics)'}
          </button>
        </div>
      </div>
      {downloadError && <p className="error" role="alert">{downloadError}</p>}
      {trip.places.some(({ place }) => place.yandexSearchExpiresAt !== undefined) && (
        <p className="muted">PDF и календарный файл включают места из каталога.</p>
      )}
      {groups.map(([day, visits]) => (
        <div key={day}>
          <h3 className={styles.calendarDay}>{day}</h3>
          <ul className={styles.visitList}>
            {visits.map((visit) => (
              <li key={visit.place.id}>
                <VisitForm
                  key={JSON.stringify([visit.plannedAt, visit.note])}
                  visit={visit}
                  startDate={trip.startDate}
                  busy={busy || downloading !== null}
                  onSave={onSave}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </section>
  );
}
