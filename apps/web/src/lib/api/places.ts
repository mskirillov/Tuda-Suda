import {
  PlaceSchema,
  SearchPlacesQuerySchema,
  SemanticSearchQuerySchema,
  type Place,
  type SearchPlacesParams,
  type SemanticSearchParams,
} from '@tuda-suda/contracts';
import { z } from 'zod';
import { USE_MOCKS } from '@/lib/config';
import { MOCK_PLACES, searchMockPlaces } from '@/lib/mocks/places';
import { ApiError, request, toQuery } from './client';

const PlaceListSchema = z.array(PlaceSchema);
const NEAR_DEGREES = 0.15;

export async function searchPlaces(params: SearchPlacesParams): Promise<Place[]> {
  if (!USE_MOCKS) {
    return request(`/places/search${toQuery(params)}`, PlaceListSchema);
  }

  const filters = SearchPlacesQuerySchema.parse(params);
  const city = filters.city?.toLowerCase();
  const cuisine = filters.cuisine?.toLowerCase();
  const { lat, lon, category, maxBudget, minRating, accessible, kidsFriendly, limit } =
    filters;

  return MOCK_PLACES.filter((place) => {
    if (city) {
      if (place.city.toLowerCase() !== city) return false;
    } else if (lat !== undefined && lon !== undefined) {
      if (
        Math.abs(place.lat - lat) > NEAR_DEGREES ||
        Math.abs(place.lon - lon) > NEAR_DEGREES
      ) {
        return false;
      }
    }

    return (
      (!category || place.category === category) &&
      (!cuisine || place.cuisine.includes(cuisine)) &&
      (maxBudget === undefined || (place.avgCheck !== null && place.avgCheck <= maxBudget)) &&
      (minRating === undefined || (place.rating !== null && place.rating >= minRating)) &&
      (!accessible || place.accessible === true) &&
      (!kidsFriendly || place.kidsFriendly === true)
    );
  })
    .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1))
    .slice(0, limit);
}

export async function getPlace(id: string): Promise<Place> {
  if (!USE_MOCKS) {
    return request(`/places/${encodeURIComponent(id)}`, PlaceSchema);
  }

  const place = MOCK_PLACES.find((candidate) => candidate.id === id);
  if (!place) throw new ApiError(404, 'Место не найдено');
  return place;
}

export async function semanticSearch(
  params: SemanticSearchParams,
): Promise<Place[]> {
  if (!USE_MOCKS) {
    return request(`/rag/search${toQuery(params)}`, PlaceListSchema);
  }

  const { q, city, limit } = SemanticSearchQuerySchema.parse(params);
  const places = city
    ? MOCK_PLACES.filter((place) => place.city.toLowerCase() === city.toLowerCase())
    : MOCK_PLACES;
  return searchMockPlaces(q, places).slice(0, limit);
}
