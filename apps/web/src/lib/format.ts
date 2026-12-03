import type { Place } from '@tuda-suda/contracts';

const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
});

export function formatRating(rating: number | null, source?: Place['ratingSource']): string {
  if (rating === null) {
    return 'нет рейтинга';
  }

  const score = rating.toFixed(1);
  if (source === 'service_demo') {
    return `Оценка сервиса · ★ ${score.replace('.', ',')}`;
  }
  if (source === 'team') {
    return `Оценка команды · ★ ${score.replace('.', ',')}`;
  }

  return source === 'yandex' ? `★ ${score.replace('.', ',')} · Яндекс Карты` : `★ ${score}`;
}

export function formatPlaceRating(
  place: Pick<Place, 'rating' | 'ratingSource' | 'serviceRating'>,
): string {
  const { rating, ratingSource, serviceRating } = place;
  return serviceRating === undefined
    ? formatRating(rating, ratingSource)
    : formatRating(serviceRating, 'service_demo');
}

export function formatCheck(avgCheck: number | null): string {
  if (avgCheck === null) {
    return '';
  }

  return `~${rubles.format(avgCheck)}`;
}

export function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}
