import { CATEGORY_LABELS, type Place } from '@tuda-suda/contracts';
import type { ReactNode } from 'react';
import { formatCheck, formatRating } from '@/lib/format';
import styles from './places.module.css';

interface PlaceCardProps {
  place: Place;
  selected: boolean;
  onSelect: (id: string) => void;
  actions?: ReactNode;
}

export function PlaceCard({
  place,
  selected,
  onSelect,
  actions,
}: PlaceCardProps) {
  const check = formatCheck(place.avgCheck);
  const description = place.description?.trim();

  return (
    <article
      className={selected ? `${styles.card} ${styles.selected}` : styles.card}
    >
      <div className={styles.top}>
        <h3 className={styles.name}>
          <button
            className={styles.select}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(place.id)}
          >
            {place.name}
          </button>
        </h3>
        <span className={styles.rating}>
          {place.yandexSearchExpiresAt === undefined
            ? formatRating(place.rating, place.ratingSource)
            : 'Яндекс Карты'}
        </span>
      </div>
      <div className={styles.meta}>
        {CATEGORY_LABELS[place.category]}
        {check && ` · ${check}`}
      </div>
      {place.address && <div className={styles.meta}>{place.address}</div>}
      {(place.accessible || place.kidsFriendly) && (
        <div className={styles.badges}>
          {place.accessible && <span>Доступная среда</span>}
          {place.kidsFriendly && <span>Можно с детьми</span>}
        </div>
      )}
      {selected && (
        <p className={styles.description}>
          {description || 'Описание пока не добавлено'}
        </p>
      )}
      {actions && <div className={styles.actions}>{actions}</div>}
    </article>
  );
}
