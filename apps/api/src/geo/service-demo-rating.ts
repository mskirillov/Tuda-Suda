import { createHash } from 'node:crypto';
import type { Place } from '@tuda-suda/contracts';

function demoRating(placeId: string): number {
  const hash = createHash('sha256').update(`service-demo:${placeId}`).digest();
  return (47 + (hash[0] % 4)) / 10;
}

export function withDemoRating(place: Place): Place {
  if (place.rating !== null) return place;

  const placeId = place.yandexOrganizationId ?? place.id;
  return {
    ...place,
    rating: demoRating(placeId),
    ratingSource: 'service_demo',
  };
}

export function withCatalogServiceRating(place: Place): Place {
  if (
    place.serviceRating !== undefined ||
    !place.yandexOrganizationId ||
    (place.rating !== null && place.ratingSource !== 'yandex')
  ) {
    return place;
  }
  return { ...place, serviceRating: demoRating(place.yandexOrganizationId) };
}
