import {
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import {
  PlaceSchema,
  TripPlaceSchema,
  type TripPlace,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { createClient } from 'redis';
import { z } from 'zod';
import { env } from '../config/env';
import { withDemoRating } from './service-demo-rating';

const CacheEntrySchema = z.object({
  places: z
    .array(
      PlaceSchema.omit({ yandexSearchExpiresAt: true, yandexCacheRef: true }),
    )
    .max(10),
  expiresAt: z.number().int().positive(),
  fetchedAt: z.number().int().positive(),
});

export type YandexSearchCacheEntry = z.infer<typeof CacheEntrySchema>;
const StoredVisitSchema = TripPlaceSchema.omit({ place: true }).extend({
  placeJson: z.string(),
});
const DAY_MS = 86_400_000;

const UPDATE_CACHED_SEARCH = `
if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
return redis.call('SET', KEYS[1], ARGV[2], 'XX', 'KEEPTTL')
`;

const UPDATE_SAVED_VISIT = `
local saved = redis.call('HGET', KEYS[1], ARGV[1])
if not saved then return 0 end
local visit = cjson.decode(saved)
for key, value in pairs(cjson.decode(ARGV[2])) do visit[key] = value end
return redis.call('HSETEX', KEYS[1], 'FXX', 'KEEPTTL', 'FIELDS', 1, ARGV[1], cjson.encode(visit))
`;

@Injectable()
export class YandexSearchCache implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(YandexSearchCache.name);
  private client?: ReturnType<typeof createClient>;

  onModuleInit() {
    if (!env.YANDEX_SEARCH_KEY || !env.YANDEX_CACHE_REDIS_URL) return;
    const client = createClient({
      url: env.YANDEX_CACHE_REDIS_URL,
      disableOfflineQueue: true,
      socket: { connectTimeout: 1000 },
      commandOptions: { timeout: 600 },
    });
    let logged = false;
    client.on('error', () => {
      if (!logged) this.logger.warn('Кэш поиска Яндекса временно недоступен');
      logged = true;
    });
    client.on('ready', () => {
      logged = false;
    });
    this.client = client;
    void client.connect().catch(() => undefined);
  }

  onModuleDestroy() {
    if (this.client?.isOpen) this.client.destroy();
  }

  async get(key: string): Promise<YandexSearchCacheEntry | undefined> {
    if (!this.client?.isReady) return;
    try {
      const cacheKey = `yandex:organizations:v1:${key}`;
      const value = await this.client.get(cacheKey);
      if (!value) return;
      const entry = CacheEntrySchema.safeParse(JSON.parse(value));
      if (!entry.success || entry.data.expiresAt <= Date.now()) return;

      const cached = entry.data;
      if (cached.places.some(({ rating }) => rating === null)) {
        cached.places = cached.places.map(withDemoRating);
        // Fill in older entries while keeping their original expiration.
        await this.client
          .eval(UPDATE_CACHED_SEARCH, {
            keys: [cacheKey],
            arguments: [value, JSON.stringify(cached)],
          })
          .catch(() => undefined);
      }
      if (cached.expiresAt > Date.now()) return cached;
    } catch {
      // The search can proceed even when the cache is unavailable.
    }
  }

  async putIfAbsent(
    key: string,
    entry: YandexSearchCacheEntry,
  ): Promise<boolean> {
    if (!this.client?.isReady) return false;
    const saved = await this.client
      .set(`yandex:organizations:v1:${key}`, JSON.stringify(entry), {
        condition: 'NX',
        expiration: { type: 'PXAT', value: entry.expiresAt },
      })
      .catch(() => null);
    return saved === 'OK';
  }

  async listTripPlaces(tripId: string): Promise<TripPlace[]> {
    if (!this.client?.isReady) return [];
    try {
      const fields = await this.client.hGetAll(this.tripKey(tripId));
      const places: TripPlace[] = [];
      for (const value of Object.values(fields)) {
        const parsed = StoredVisitSchema.safeParse(JSON.parse(value));
        if (parsed.success) {
          const { placeJson, ...visit } = parsed.data;
          const place = PlaceSchema.safeParse(JSON.parse(placeJson));
          if (
            place.success &&
            (place.data.yandexSearchExpiresAt ?? 0) > Date.now()
          ) {
            places.push({ ...visit, place: place.data });
          }
        }
      }
      return places.sort(
        (a, b) => a.order - b.order || a.place.id.localeCompare(b.place.id),
      );
    } catch {
      return [];
    }
  }

  async addTripPlace(
    tripId: string,
    placeId: string,
    cacheRef: string,
  ): Promise<void> {
    const client = this.requireClient();
    const cached = await this.get(cacheRef);
    const place = cached?.places.find(({ id }) => id === placeId);
    if (!cached || !place?.yandexOrganizationId) {
      throw new NotFoundException('Карточка устарела. Повторите поиск в чате.');
    }
    const now = Date.now();
    const expiresAt = Math.min(
      now + 7 * DAY_MS,
      cached.fetchedAt + 30 * DAY_MS,
    );
    if (expiresAt <= now)
      throw new NotFoundException('Карточка устарела. Повторите поиск в чате.');
    const visit = {
      placeJson: JSON.stringify({ ...place, yandexSearchExpiresAt: expiresAt }),
      note: null,
      plannedAt: null,
      order: now,
    };
    await client
      .hSetEx(
        this.tripKey(tripId),
        { [placeId]: JSON.stringify(visit) },
        {
          mode: 'FNX',
          expiration: { type: 'PXAT', value: expiresAt },
        },
      )
      .catch(() => {
        throw new ServiceUnavailableException(
          'Не удалось сохранить временную карточку. Попробуйте позже.',
        );
      });
  }

  async updateTripPlace(
    tripId: string,
    placeId: string,
    changes: UpdateTripPlaceBody,
  ): Promise<boolean> {
    const result = await this.requireClient().eval(UPDATE_SAVED_VISIT, {
      keys: [this.tripKey(tripId)],
      arguments: [placeId, JSON.stringify(changes)],
    });
    return result === 1;
  }

  async removeTripPlace(tripId: string, placeId: string): Promise<void> {
    await this.requireClient().hDel(this.tripKey(tripId), placeId);
  }

  async clearTripPlaces(tripId: string): Promise<void> {
    if (this.client?.isReady)
      await this.client.del(this.tripKey(tripId)).catch(() => undefined);
  }

  private requireClient() {
    if (!this.client?.isReady) {
      throw new ServiceUnavailableException(
        'Хранилище временных карточек сейчас недоступно.',
      );
    }
    return this.client;
  }

  private tripKey(tripId: string) {
    return `yandex:trip:v1:${tripId}`;
  }
}
