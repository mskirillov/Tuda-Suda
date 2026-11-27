import { z } from 'zod';
import { PlaceSchema } from './places';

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

const DateOnly = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Дата в формате ГГГГ-ММ-ДД');
export const CreateTripSchema = z.object({
  title: z.string().trim().min(1, 'Введите название').max(80),
  city: z.string().trim().max(80).optional(),
  startDate: DateOnly.optional(),
  endDate: DateOnly.optional(),
});
export type CreateTripBody = z.infer<typeof CreateTripSchema>;

export const AddTripPlaceSchema = z.object({ placeId: z.string().min(1) });
export type AddTripPlaceBody = z.infer<typeof AddTripPlaceSchema>;

export const UpdateTripPlaceSchema = z.object({
  plannedAt: z.string().datetime({ offset: true }).nullable().optional(),
  note: z.string().max(300).nullable().optional(),
});
export type UpdateTripPlaceBody = z.infer<typeof UpdateTripPlaceSchema>;
