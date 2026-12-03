import type { TripDates } from '@tuda-suda/contracts';
import styles from './trips.module.css';

export function TripDateFields({
  dates,
  disabled,
}: {
  dates?: TripDates;
  disabled: boolean;
}) {
  return (
    <div className={styles.dateFields}>
      <label>
        Дата начала
        <input
          className="input"
          name="startDate"
          type="date"
          defaultValue={dates?.startDate ?? ''}
          disabled={disabled}
        />
      </label>
      <label>
        Дата окончания
        <input
          className="input"
          name="endDate"
          type="date"
          defaultValue={dates?.endDate ?? ''}
          disabled={disabled}
        />
      </label>
    </div>
  );
}
