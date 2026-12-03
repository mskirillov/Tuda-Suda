import {
  IcsSchema,
  OkSchema,
  TripDatesSchema,
  TripDetailsSchema,
  TripSchema,
  type CreateTripBody,
  type Trip,
  type TripDates,
  type TripDetails,
  type UpdateTripPlaceBody,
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

export async function updateTripDates(id: string, dates: TripDates): Promise<TripDates> {
  if (USE_MOCKS) return mockTrips.updateDates(id, dates);
  return request(`/trips/${encodeURIComponent(id)}/dates`, TripDatesSchema, {
    method: 'PATCH',
    body: JSON.stringify(dates),
  });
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

export async function addPlaceToTrip(tripId: string, placeId: string, yandexCacheRef?: string) {
  if (USE_MOCKS) {
    mockTrips.addPlace(tripId, placeId);
    return { ok: true as const };
  }
  return request(`/trips/${encodeURIComponent(tripId)}/places`, OkSchema, {
    method: 'POST',
    body: JSON.stringify({ placeId, yandexCacheRef }),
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

export async function updateTripPlace(
  tripId: string,
  placeId: string,
  body: UpdateTripPlaceBody,
) {
  if (USE_MOCKS) {
    mockTrips.updatePlace(tripId, placeId, body);
    return { ok: true as const };
  }
  return request(
    `/trips/${encodeURIComponent(tripId)}/places/${encodeURIComponent(placeId)}`,
    OkSchema,
    { method: 'PATCH', body: JSON.stringify(body) },
  );
}

export async function downloadTripIcs(tripId: string) {
  const { filename, content } = USE_MOCKS
    ? {
        filename: `tuda-suda-${tripId}.ics`,
        content: 'BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Tuda-Suda//Mock Calendar//RU\r\nEND:VCALENDAR\r\n',
      }
    : await request(`/trips/${encodeURIComponent(tripId)}/ics`, IcsSchema);

  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
