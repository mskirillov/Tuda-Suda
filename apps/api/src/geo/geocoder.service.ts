import {
  BadGatewayException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { GeocodeResultSchema, type GeocodeResult } from '@tuda-suda/contracts';
import { z } from 'zod';
import { env } from '../config/env';
import { fetchYandex } from './yandex-response';

const GeocoderResponse = z.object({
  response: z.object({
    GeoObjectCollection: z.object({
      featureMember: z.array(
        z.object({
          GeoObject: z.object({
            name: z.string(),
            description: z.string().optional(),
            Point: z.object({ pos: z.string() }),
          }),
        }),
      ),
    }),
  }),
});

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_LIMIT = 200;

@Injectable()
export class GeocoderService {
  private readonly cache = new Map<
    string,
    { result: GeocodeResult; expiresAt: number }
  >();

  async geocode(query: string): Promise<GeocodeResult> {
    if (!env.YANDEX_GEOCODER_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_GEOCODER_KEY');
    }

    const text = query.trim();
    const key = text.toLowerCase();
    const cached = this.cache.get(key);
    if (cached && cached.expiresAt > Date.now()) return cached.result;
    this.cache.delete(key);

    const url = new URL('https://geocode-maps.yandex.ru/v1/');
    url.search = new URLSearchParams({
      apikey: env.YANDEX_GEOCODER_KEY,
      geocode: text,
      format: 'json',
      results: '1',
      lang: 'ru_RU',
    }).toString();

    const data = await fetchYandex(url, GeocoderResponse, 5000, 'Геокодер');
    const first = data.response.GeoObjectCollection.featureMember[0]?.GeoObject;
    if (!first) throw new NotFoundException(`Не удалось найти «${text}»`);

    const parts = first.Point.pos.trim().split(/\s+/);
    const [lon, lat] = parts.map(Number);
    const parsed = GeocodeResultSchema.safeParse({
      name: [first.name, first.description].filter(Boolean).join(', '),
      lat,
      lon,
    });
    if (parts.length !== 2 || !parsed.success) {
      throw new BadGatewayException('Геокодер вернул неверные координаты');
    }

    if (this.cache.size >= CACHE_LIMIT) {
      const oldest = this.cache.keys().next();
      if (!oldest.done) this.cache.delete(oldest.value);
    }
    this.cache.set(key, {
      result: parsed.data,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return parsed.data;
  }
}
