const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
});

export function formatRating(rating: number | null, source?: 'yandex'): string {
  if (rating === null) {
    return 'нет рейтинга';
  }

  const score = rating.toFixed(1);
  return source === 'yandex' ? `★ ${score.replace('.', ',')} · Яндекс Карты` : `★ ${score}`;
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
