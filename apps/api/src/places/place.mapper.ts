import type { Place as PlaceRow } from '@prisma/client';
import {
  PlaceCategorySchema,
  YandexOrganizationIdSchema,
  type Place,
} from '@tuda-suda/contracts';
import { withCatalogServiceRating } from '../geo/service-demo-rating';

const StoredCategorySchema = PlaceCategorySchema.catch('other');

export function toPlaceDto(row: PlaceRow): Place {
  const yandexOrganizationId =
    row.source === 'yandex' && row.externalId?.startsWith('ya-')
      ? YandexOrganizationIdSchema.safeParse(row.externalId.slice(3))
      : undefined;

  return withCatalogServiceRating({
    id: row.id,
    name: row.name,
    category: StoredCategorySchema.parse(row.category),
    cuisine: row.cuisine,
    address: row.address,
    city: row.city,
    lat: row.lat,
    lon: row.lon,
    rating: row.rating,
    ...(row.source === 'team' && row.rating !== null && {
      ratingSource: 'team' as const,
    }),
    ...(yandexOrganizationId?.success &&
      row.yandexRatingUpdatedAt &&
      row.rating !== null && {
        ratingSource: 'yandex' as const,
      }),
    avgCheck: row.avgCheck,
    accessible: row.accessible,
    kidsFriendly: row.kidsFriendly,
    description: row.description,
    ...(yandexOrganizationId?.success && {
      yandexOrganizationId: yandexOrganizationId.data,
    }),
  });
}
