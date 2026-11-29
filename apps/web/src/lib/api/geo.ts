import { GeocodeResultSchema, type GeocodeResult } from '@tuda-suda/contracts';
import { USE_MOCKS } from '@/lib/config';
import { ApiError, request, toQuery } from './client';

const mockCities = new Map<string, GeocodeResult>([
  ['екатеринбург', { name: 'Екатеринбург', lat: 56.8389, lon: 60.6057 }],
  ['москва', { name: 'Москва', lat: 55.7558, lon: 37.6173 }],
]);

export async function geocode(q: string): Promise<GeocodeResult> {
  if (!USE_MOCKS) {
    return request(`/geo/geocode${toQuery({ q })}`, GeocodeResultSchema);
  }

  const city = mockCities.get(q.trim().toLowerCase());
  if (!city) {
    throw new ApiError(404, 'В деморежиме доступны Екатеринбург и Москва');
  }
  return city;
}
