'use client';

import { TripDatesSchema, type TripDates } from '@tuda-suda/contracts';
import { useState, type FormEvent } from 'react';
import { TripDateFields } from './TripDateFields';
import styles from './trips.module.css';

export function TripDatesEditor({
  dates,
  busy,
  onSave,
}: {
  dates: TripDates;
  busy: boolean;
  onSave: (dates: TripDates) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string>();

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = new FormData(event.currentTarget);
    const parsed = TripDatesSchema.safeParse({
      startDate: values.get('startDate') || null,
      endDate: values.get('endDate') || null,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Проверьте даты поездки');
      return;
    }

    setError(undefined);
    try {
      await onSave(parsed.data);
      setEditing(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Не удалось сохранить даты поездки',
      );
    }
  }

  return (
    <div className={styles.datesEditor}>
      {editing ? (
        <form
          className={styles.datesForm}
          onSubmit={(event) => void save(event)}
        >
          <TripDateFields dates={dates} disabled={busy} />
          <div className={styles.calendarActions}>
            <button type="submit" className="btn" disabled={busy}>
              Сохранить даты
            </button>
            <button
              type="button"
              className="btn-ghost"
              disabled={busy}
              onClick={() => {
                setEditing(false);
                setError(undefined);
              }}
            >
              Отмена
            </button>
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </form>
      ) : (
        <button
          type="button"
          className="btn-ghost"
          disabled={busy}
          onClick={() => setEditing(true)}
        >
          {dates.startDate || dates.endDate
            ? 'Изменить даты поездки'
            : 'Добавить даты поездки'}
        </button>
      )}
    </div>
  );
}
