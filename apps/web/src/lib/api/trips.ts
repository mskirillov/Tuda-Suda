import {
  OkSchema,
  TripDetailsSchema,
  TripSchema,
  type CreateTripBody,
  type Trip,
  type TripDetails,
} from '@tuda-suda/contracts';
import { z } from 'zod';
import { USE_MOCKS } from '@/lib/config';
import { mockTrips } from '@/lib/mocks/trips';
import { request } from './client';

const TripListSchema = z.array(TripSchema);

export async function listTrips(): Promise<Trip[]> {
  if (USE_MOCKS) return mockTrips.list();
  return request('/trips', TripListSchema);
}

export async function createTrip(body: CreateTripBody): Promise<Trip> {
  if (USE_MOCKS) return mockTrips.create(body);
  return request('/trips', TripSchema, {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export async function getTrip(id: string): Promise<TripDetails> {
  if (USE_MOCKS) return mockTrips.get(id);
  return request(`/trips/${encodeURIComponent(id)}`, TripDetailsSchema);
}

export async function deleteTrip(id: string) {
  if (USE_MOCKS) {
    mockTrips.remove(id);
    return { ok: true as const };
  }
  return request(`/trips/${encodeURIComponent(id)}`, OkSchema, {
    method: 'DELETE',
  });
}

export async function addPlaceToTrip(tripId: string, placeId: string) {
  if (USE_MOCKS) {
    mockTrips.addPlace(tripId, placeId);
    return { ok: true as const };
  }
  return request(`/trips/${encodeURIComponent(tripId)}/places`, OkSchema, {
    method: 'POST',
    body: JSON.stringify({ placeId }),
  });
}

export async function removePlaceFromTrip(tripId: string, placeId: string) {
  if (USE_MOCKS) {
    mockTrips.removePlace(tripId, placeId);
    return { ok: true as const };
  }
  return request(
    `/trips/${encodeURIComponent(tripId)}/places/${encodeURIComponent(placeId)}`,
    OkSchema,
    { method: 'DELETE' },
  );
}
