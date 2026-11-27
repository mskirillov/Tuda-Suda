import { z } from 'zod';

export const LatLonSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type LatLon = z.infer<typeof LatLonSchema>;

export const GeocodeResultSchema = LatLonSchema.extend({ name: z.string() });
export type GeocodeResult = z.infer<typeof GeocodeResultSchema>;

export const ApiErrorSchema = z.object({
  statusCode: z.number(),
  message: z.string(),
});
export type ApiError = z.infer<typeof ApiErrorSchema>;

export const OkSchema = z.object({ ok: z.literal(true) });

// Строка "false" в URL должна стать false, а не true.
export const QueryBool = z.union([
  z.boolean(),
  z.enum(['true', 'false']).transform((value) => value === 'true'),
]);
