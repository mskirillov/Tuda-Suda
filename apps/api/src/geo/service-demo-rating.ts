import { createHash } from 'node:crypto';
import type { Place } from '@tuda-suda/contracts';

export function withDemoRating(place: Place): Place {
  if (place.rating !== null) return place;

  const placeId = place.yandexOrganizationId ?? place.id;
  const hash = createHash('sha256').update(`service-demo:${placeId}`).digest();
  const rating = (47 + (hash[0] % 4)) / 10;

  return { ...place, rating, ratingSource: 'service_demo' };
}
