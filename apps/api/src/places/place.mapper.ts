import type { Place as PlaceRow } from '@prisma/client';
import { PlaceCategorySchema, type Place } from '@tuda-suda/contracts';

const StoredCategorySchema = PlaceCategorySchema.catch('other');

export function toPlaceDto(row: PlaceRow): Place {
  return {
    id: row.id,
    name: row.name,
    category: StoredCategorySchema.parse(row.category),
    cuisine: row.cuisine,
    address: row.address,
    city: row.city,
    lat: row.lat,
    lon: row.lon,
    rating: row.rating,
    avgCheck: row.avgCheck,
    accessible: row.accessible,
    kidsFriendly: row.kidsFriendly,
    description: row.description,
  };
}
