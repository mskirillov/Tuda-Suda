const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  maximumFractionDigits: 0,
});

export function formatRating(rating: number | null): string {
  if (rating === null) {
    return 'нет рейтинга';
  }

  return `★ ${rating.toFixed(1)}`;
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
