import type { Trip } from '@tuda-suda/contracts';
import styles from './trips.module.css';

const dateFormatter = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'medium',
  timeZone: 'UTC',
});

export function TripMetadata({ trip }: { trip: Trip }) {
  const start =
    trip.startDate && dateFormatter.format(new Date(trip.startDate));
  const end = trip.endDate && dateFormatter.format(new Date(trip.endDate));
  const dates =
    start && end
      ? `${start} — ${end}`
      : start
        ? `с ${start}`
        : end
          ? `до ${end}`
          : null;
  const noun = new Intl.PluralRules('ru').select(trip.placesCount);
  const placeCount = `${trip.placesCount} ${noun === 'one' ? 'место' : noun === 'few' ? 'места' : 'мест'}`;

  return (
    <p className={styles.meta}>
      {[trip.city, dates, placeCount].filter(Boolean).join(' · ')}
    </p>
  );
}
