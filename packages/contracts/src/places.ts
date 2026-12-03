import { z } from 'zod';
import { QueryBool } from './common';

export const PLACE_CATEGORIES = [
  'restaurant', 'cafe', 'bar', 'museum',
  'monument', 'park', 'theatre', 'other',
] as const;
export const PlaceCategorySchema = z.enum(PLACE_CATEGORIES);
export type PlaceCategory = z.infer<typeof PlaceCategorySchema>;

export const CATEGORY_LABELS: Record<PlaceCategory, string> = {
  restaurant: 'Ресторан',
  cafe: 'Кафе',
  bar: 'Бар',
  museum: 'Музей',
  monument: 'Достопримечательность',
  park: 'Парк',
  theatre: 'Театр',
  other: 'Другое',
};

export const YandexOrganizationIdSchema = z.string().regex(/^\d{1,20}$/);
export const YandexCacheRefSchema = z.string().regex(/^[a-f0-9]{64}$/);

export const PlaceSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: PlaceCategorySchema,
  cuisine: z.array(z.string()),
  address: z.string(),
  city: z.string(),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  rating: z.number().min(0).max(5).nullable(),
  ratingSource: z.enum(['yandex', 'service_demo', 'team']).optional(),
  serviceRating: z.number().min(0).max(5).optional(),
  avgCheck: z.number().nonnegative().nullable(),
  accessible: z.boolean().nullable(),
  kidsFriendly: z.boolean().nullable(),
  description: z.string().nullable(),
  yandexOrganizationId: YandexOrganizationIdSchema.optional(),
  yandexSearchExpiresAt: z.number().int().positive().optional(),
  yandexCacheRef: YandexCacheRefSchema.optional(),
});
export type Place = z.infer<typeof PlaceSchema>;

export const SearchPlacesQuerySchema = z.object({
  city: z.string().trim().min(1).optional(),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lon: z.coerce.number().min(-180).max(180).optional(),
  category: PlaceCategorySchema.optional(),
  cuisine: z.string().trim().min(1).optional(),
  maxBudget: z.coerce.number().int().positive().optional(),
  minRating: z.coerce.number().min(0).max(5).optional(),
  accessible: QueryBool.optional(),
  kidsFriendly: QueryBool.optional(),
  limit: z.coerce.number().int().min(1).max(100).default(10),
});
export type SearchPlacesQuery = z.infer<typeof SearchPlacesQuerySchema>;
export type SearchPlacesParams = z.input<typeof SearchPlacesQuerySchema>;

export const SemanticSearchQuerySchema = SearchPlacesQuerySchema.extend({
  q: z.string().trim().min(2).max(300),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});
export type SemanticSearchQuery = z.infer<typeof SemanticSearchQuerySchema>;
export type SemanticSearchParams = z.input<typeof SemanticSearchQuerySchema>;

export const ImportPlacesSchema = z.object({
  text: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
});
export type ImportPlacesBody = z.infer<typeof ImportPlacesSchema>;
