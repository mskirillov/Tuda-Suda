import { z } from 'zod';
import { PlaceSchema, YandexCacheRefSchema } from './places';

export const TripSchema = z.object({
  id: z.string(),
  title: z.string(),
  city: z.string().nullable(),
  startDate: z.string().nullable(),
  endDate: z.string().nullable(),
  placesCount: z.number(),
  createdAt: z.string(),
});
export type Trip = z.infer<typeof TripSchema>;

export const TripPlaceSchema = z.object({
  place: PlaceSchema,
  plannedAt: z.string().nullable(),
  note: z.string().nullable(),
  order: z.number(),
});
export type TripPlace = z.infer<typeof TripPlaceSchema>;

export const TripDetailsSchema = TripSchema.extend({
  places: z.array(TripPlaceSchema),
});
export type TripDetails = z.infer<typeof TripDetailsSchema>;

const DateOnly = z.string().date('Дата в формате ГГГГ-ММ-ДД')
  .refine((date) => !date.startsWith('0000-'), 'Укажите год от 0001');
const tripDateOrderError = {
  path: ['endDate'],
  message: 'Дата окончания должна быть не раньше даты начала',
};

function datesInOrder({ startDate, endDate }: { startDate?: string | null; endDate?: string | null }) {
  return !startDate || !endDate || startDate <= endDate;
}

export const TripDatesSchema = z.object({
  startDate: DateOnly.nullable(),
  endDate: DateOnly.nullable(),
}).refine(datesInOrder, tripDateOrderError);
export type TripDates = z.infer<typeof TripDatesSchema>;

export const CreateTripSchema = z.object({
  title: z.string().trim().min(1, 'Введите название').max(80),
  city: z.string().trim().max(80).optional(),
  startDate: DateOnly.optional(),
  endDate: DateOnly.optional(),
}).refine(datesInOrder, tripDateOrderError);
export type CreateTripBody = z.infer<typeof CreateTripSchema>;

export const AddTripPlaceSchema = z.object({
  placeId: z.string().min(1),
  yandexCacheRef: YandexCacheRefSchema.optional(),
});
export type AddTripPlaceBody = z.infer<typeof AddTripPlaceSchema>;

export const UpdateTripPlaceSchema = z.object({
  plannedAt: z.string().datetime({ offset: true })
    .refine((value) => Number.isFinite(Date.parse(value)), 'Укажи корректную дату визита')
    .nullable().optional(),
  note: z.string().max(300).nullable().optional(),
}).refine(({ plannedAt, note }) => plannedAt !== undefined || note !== undefined, {
  message: 'Укажи дату визита или заметку',
});
export type UpdateTripPlaceBody = z.infer<typeof UpdateTripPlaceSchema>;

export const VISIT_BEFORE_TRIP_START = 'Визит нельзя назначить раньше начала поездки';

export function isVisitBeforeTripStart(plannedAt: string, startDate: string | null): boolean {
  // Compare the visit's calendar date in its supplied offset before converting to UTC.
  return startDate !== null && plannedAt.slice(0, 10) < startDate;
}

export const IcsSchema = z.object({ filename: z.string(), content: z.string() });
export type TripIcs = z.infer<typeof IcsSchema>;
