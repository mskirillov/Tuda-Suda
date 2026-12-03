import {
  CreateTripSchema,
  isVisitBeforeTripStart,
  TripDetailsSchema,
  TripDatesSchema,
  UpdateTripPlaceSchema,
  VISIT_BEFORE_TRIP_START,
  type CreateTripBody,
  type Trip,
  type TripDates,
  type TripDetails,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { ApiError } from '@/lib/api/client';
import { MOCK_PLACES } from './places';

type StoredTrip = Omit<TripDetails, 'placesCount'>;

const trips = new Map<string, StoredTrip>();
let nextId = 1;

function getStoredTrip(id: string): StoredTrip {
  const trip = trips.get(id);
  if (!trip) throw new ApiError(404, 'Поездка не найдена');
  return trip;
}

function toTrip({ places, ...fields }: StoredTrip): Trip {
  return { ...fields, placesCount: places.length };
}

export const mockTrips = {
  list(): Trip[] {
    return Array.from(trips.values(), toTrip).reverse();
  },

  create(body: CreateTripBody): Trip {
    const { title, city, startDate, endDate } = CreateTripSchema.parse(body);
    const trip: StoredTrip = {
      id: `t${nextId++}`,
      title,
      city: city ?? null,
      startDate: startDate ?? null,
      endDate: endDate ?? null,
      createdAt: new Date().toISOString(),
      places: [],
    };
    trips.set(trip.id, trip);
    return toTrip(trip);
  },

  get(id: string): TripDetails {
    const trip = getStoredTrip(id);
    return TripDetailsSchema.parse({ ...toTrip(trip), places: trip.places });
  },

  updateDates(id: string, dates: TripDates): TripDates {
    const trip = getStoredTrip(id);
    const value = TripDatesSchema.parse(dates);
    Object.assign(trip, value);
    return value;
  },

  remove(id: string): void {
    getStoredTrip(id);
    trips.delete(id);
  },

  addPlace(id: string, placeId: string): void {
    const trip = getStoredTrip(id);
    const place = MOCK_PLACES.find((item) => item.id === placeId);
    if (!place) throw new ApiError(404, 'Место не найдено');
    if (trip.places.some((item) => item.place.id === placeId)) return;

    const lastOrder = trip.places.at(-1)?.order ?? -1;
    trip.places.push({ place, plannedAt: null, note: null, order: lastOrder + 1 });
  },

  removePlace(id: string, placeId: string): void {
    const trip = getStoredTrip(id);
    trip.places = trip.places.filter((item) => item.place.id !== placeId);
  },

  updatePlace(id: string, placeId: string, body: UpdateTripPlaceBody): void {
    const trip = getStoredTrip(id);
    const visit = trip.places.find(({ place }) => place.id === placeId);
    if (!visit) throw new ApiError(404, 'Место в поездке не найдено');

    const { plannedAt, note } = UpdateTripPlaceSchema.parse(body);
    if (typeof plannedAt === 'string' && isVisitBeforeTripStart(plannedAt, trip.startDate)) {
      throw new ApiError(400, VISIT_BEFORE_TRIP_START);
    }
    if (plannedAt !== undefined) {
      visit.plannedAt = plannedAt === null ? null : new Date(plannedAt).toISOString();
    }
    if (note !== undefined) visit.note = note;
  },
};
