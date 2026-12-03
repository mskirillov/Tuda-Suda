import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
  YandexCacheRefSchema,
  YandexOrganizationIdSchema,
  type ImportPlacesBody,
  type LatLon,
  type Place,
  type PlaceCategory,
} from '@tuda-suda/contracts';
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { GeocoderService } from './geocoder.service';
import { withDemoRating } from './service-demo-rating';
import { fetchYandex } from './yandex-response';
import {
  YandexSearchCache,
  type YandexSearchCacheEntry,
} from './yandex-search-cache.service';

const CompanyMetaDataSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  address: z.string().optional(),
  Categories: z.array(z.object({ name: z.string() })).optional(),
  Hours: z.object({ text: z.string() }).optional().catch(undefined),
  Features: z
    .array(
      z.object({
        name: z.string().optional(),
        value: z.unknown(),
      }),
    )
    .optional()
    .catch(undefined),
});

const SearchResponse = z.object({
  features: z.array(
    z.object({
      geometry: z.object({
        coordinates: z.tuple([
          z.number().min(-180).max(180),
          z.number().min(-90).max(90),
        ]),
      }),
      properties: z.object({
        CompanyMetaData: CompanyMetaDataSchema,
      }),
    }),
  ),
});

const CATEGORY_WORDS: [string, PlaceCategory][] = [
  ['ресторан', 'restaurant'],
  ['кафе', 'cafe'],
  ['кофейн', 'cafe'],
  ['бар', 'bar'],
  ['паб', 'bar'],
  ['музей', 'museum'],
  ['парк', 'park'],
  ['сквер', 'park'],
  ['театр', 'theatre'],
  ['памятник', 'monument'],
  ['достопримечательн', 'monument'],
];

const CUISINE_WORDS = [
  ['грузин', 'georgian'],
  ['итальян', 'italian'],
  ['япон', 'japanese'],
  ['узбек', 'uzbek'],
  ['русск', 'russian'],
  ['кавказ', 'caucasian'],
] as const;

function guessCategory(names: string[]): PlaceCategory {
  const text = names.join(' ').toLowerCase();
  return CATEGORY_WORDS.find(([word]) => text.includes(word))?.[1] ?? 'other';
}

const IMPORT_LIMIT = 20;
const MAX_LIVE_CARD_SECONDS = 7 * 86_400;
const YandexPlacesRefSchema = z.object({
  key: YandexCacheRefSchema,
  fetchedAt: z.number().int().positive(),
});

export type YandexPlacesRef = z.infer<typeof YandexPlacesRefSchema>;

interface LiveSearchResult {
  places: Place[];
  reference?: YandexPlacesRef;
}

function describeOrganization(
  meta: z.infer<typeof CompanyMetaDataSchema>,
): string {
  const categories =
    meta.Categories?.map(({ name }) => name.trim()).filter(Boolean) ?? [];
  const hours = meta.Hours?.text.trim();
  const features =
    meta.Features?.flatMap(({ name, value }) =>
      value === true && name?.trim() ? [name.trim()] : [],
    ).slice(0, 3) ?? [];
  const details = [
    categories.length ? categories.join(' · ') : '',
    hours ? `Часы работы: ${hours}` : '',
    features.length ? `Особенности: ${features.join(', ')}` : '',
  ].filter(Boolean);

  return details.length
    ? details.join('. ') + '.'
    : 'В Яндекс Картах есть только базовые сведения об этом месте.';
}

interface LiveSearch {
  text: string;
  area?: string;
  location?: LatLon;
  limit: number;
  nearby?: boolean;
}

@Injectable()
export class YandexSearchService {
  private readonly pending = new Map<string, Promise<LiveSearchResult>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoder: GeocoderService,
    private readonly cache: YandexSearchCache,
  ) {}

  searchLive(input: LiveSearch): Promise<LiveSearchResult> {
    const ttlSeconds = Math.min(
      env.YANDEX_CACHE_TTL_SECONDS,
      MAX_LIVE_CARD_SECONDS,
    );
    const span = !input.area || input.nearby ? '0.06,0.06' : '0.3,0.3';
    const key = createHash('sha256')
      .update(
        JSON.stringify([
          input.text.toLowerCase(),
          input.area?.toLowerCase(),
          input.location?.lat,
          input.location?.lon,
          input.limit,
          span,
          ttlSeconds,
        ]),
      )
      .digest('hex');
    const pending = this.pending.get(key);
    if (pending) return pending;

    const result = this.loadLivePlaces(key, input, span, ttlSeconds).finally(
      () => {
        this.pending.delete(key);
      },
    );
    this.pending.set(key, result);
    return result;
  }

  async restoreLivePlaces(reference: unknown): Promise<Place[]> {
    const parsed = YandexPlacesRefSchema.safeParse(reference);
    if (!parsed.success) return [];

    const { key, fetchedAt } = parsed.data;
    if (fetchedAt + MAX_LIVE_CARD_SECONDS * 1000 <= Date.now()) return [];

    const cached = await this.cache.get(key);
    if (!cached || cached.fetchedAt !== fetchedAt) return [];
    return this.toLiveCards(cached, key);
  }

  private async loadLivePlaces(
    key: string,
    input: LiveSearch,
    span: string,
    ttlSeconds: number,
  ): Promise<LiveSearchResult> {
    if (!env.YANDEX_SEARCH_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_SEARCH_KEY');
    }

    let cached = await this.cache.get(key);
    if (!cached) {
      const places = await this.fetchLivePlaces(input, span);
      const fetchedAt = Date.now();
      const entry = {
        places,
        fetchedAt,
        expiresAt: fetchedAt + ttlSeconds * 1000,
      };

      // Concurrent API instances share the first result saved for this key.
      cached = (await this.cache.putIfAbsent(key, entry))
        ? entry
        : await this.cache.get(key);
      if (!cached) return { places: this.toLiveCards(entry) };
    }

    return {
      places: this.toLiveCards(cached, key),
      ...(cached.places.length > 0 && {
        reference: { key, fetchedAt: cached.fetchedAt },
      }),
    };
  }

  private toLiveCards(
    entry: YandexSearchCacheEntry,
    cacheKey?: string,
  ): Place[] {
    return entry.places.map((place) => {
      // Older entries may have a generic category. The first sentence stores source categories.
      const sourceCategories =
        place.category === 'monument' && place.description?.split('. ', 1)[0];
      const category = sourceCategories
        ? guessCategory([sourceCategories])
        : place.category;
      return {
        ...place,
        category: category === 'other' ? place.category : category,
        yandexSearchExpiresAt: entry.expiresAt,
        ...(cacheKey &&
          place.yandexOrganizationId && { yandexCacheRef: cacheKey }),
      };
    });
  }

  private async fetchLivePlaces(
    { text, area, location, limit }: LiveSearch,
    span: string,
  ): Promise<Place[]> {
    const center = area ? await this.geocoder.geocode(area) : location;
    const data = await this.fetchOrganizations(text, center, span, limit);
    return data.features.slice(0, limit).map(({ geometry, properties }) => {
      const meta = properties.CompanyMetaData;
      const [lon, lat] = geometry.coordinates;
      const id = YandexOrganizationIdSchema.safeParse(meta.id);
      return withDemoRating({
        id: `yandex-live-${meta.id}`,
        name: meta.name,
        category: guessCategory(
          (meta.Categories ?? []).map(({ name }) => name),
        ),
        address: meta.address ?? '',
        city: '',
        lat,
        lon,
        rating: null,
        avgCheck: null,
        cuisine: [],
        accessible: null,
        kidsFriendly: null,
        description: describeOrganization(meta),
        yandexOrganizationId: id.success ? id.data : undefined,
      });
    });
  }

  async importPlaces({
    text,
    city,
  }: ImportPlacesBody): Promise<{ saved: number }> {
    if (!env.YANDEX_SEARCH_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_SEARCH_KEY');
    }

    const center = await this.geocoder.geocode(city);
    const data = await this.fetchOrganizations(
      text,
      center,
      '0.3,0.3',
      IMPORT_LIMIT,
    );
    const query = text.toLowerCase();
    const cuisine = CUISINE_WORDS.filter(([word]) => query.includes(word)).map(
      ([, name]) => name,
    );

    const organizations = new Map<string, (typeof data.features)[number]>();
    for (const feature of data.features.slice(0, IMPORT_LIMIT)) {
      organizations.set(feature.properties.CompanyMetaData.id, feature);
    }
    if (organizations.size === 0) return { saved: 0 };

    const writes = Array.from(organizations, ([id, feature]) => {
      const meta = feature.properties.CompanyMetaData;
      const [lon, lat] = feature.geometry.coordinates;
      const externalId = `ya-${id}`;
      const fields = {
        name: meta.name,
        category: guessCategory(
          (meta.Categories ?? []).map(({ name }) => name),
        ),
        city,
        lat,
        lon,
        source: 'yandex',
      };

      return this.prisma.place.upsert({
        where: { externalId },
        create: { ...fields, externalId, cuisine, address: meta.address ?? '' },
        update: {
          ...fields,
          ...(meta.address !== undefined && { address: meta.address }),
          ...(cuisine.length > 0 && { cuisine }),
        },
      });
    });

    await this.prisma.$transaction(writes);
    return { saved: writes.length };
  }

  private fetchOrganizations(
    text: string,
    center: LatLon | undefined,
    span: string,
    limit: number,
  ) {
    if (!env.YANDEX_SEARCH_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_SEARCH_KEY');
    }
    const url = new URL('https://search-maps.yandex.ru/v1/');
    url.search = new URLSearchParams({
      apikey: env.YANDEX_SEARCH_KEY,
      text,
      type: 'biz',
      lang: 'ru_RU',
      ...(center && {
        ll: `${center.lon},${center.lat}`,
        spn: span,
        rspn: '1',
      }),
      results: String(limit),
    }).toString();
    return fetchYandex(url, SearchResponse, 8000, 'Поиск организаций');
  }
}
