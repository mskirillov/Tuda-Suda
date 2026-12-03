import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import {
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
import { fetchYandex } from './yandex-response';
import { YandexSearchCache } from './yandex-search-cache.service';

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
  ['памятник', 'monument'],
  ['достопримечательн', 'monument'],
  ['парк', 'park'],
  ['сквер', 'park'],
  ['театр', 'theatre'],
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
const LIVE_CARD_MS = 5 * 60_000;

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
  private readonly pending = new Map<string, Promise<Place[]>>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoder: GeocoderService,
    private readonly cache: YandexSearchCache,
  ) {}

  searchLive(input: LiveSearch): Promise<Place[]> {
    const span = !input.area || input.nearby ? '0.06,0.06' : '0.3,0.3';
    const hash = createHash('sha256')
      .update(
        JSON.stringify([
          input.text.toLowerCase(),
          input.area?.toLowerCase(),
          input.location?.lat,
          input.location?.lon,
          input.limit,
          span,
          env.YANDEX_CACHE_TTL_SECONDS,
        ]),
      )
      .digest('hex');
    const key = hash;
    const pending = this.pending.get(key);
    if (pending) return pending;

    const result = this.loadLivePlaces(key, input, span).finally(() => {
      this.pending.delete(key);
    });
    this.pending.set(key, result);
    return result;
  }

  private async loadLivePlaces(
    key: string,
    input: LiveSearch,
    span: string,
  ): Promise<Place[]> {
    if (!env.YANDEX_SEARCH_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_SEARCH_KEY');
    }
    let entry = await this.cache.get(key);
    let availableInCache = entry !== undefined;
    if (!entry) {
      const places = await this.fetchLivePlaces(input, span);
      const fetchedAt = Date.now();
      const expiresAt = fetchedAt + env.YANDEX_CACHE_TTL_SECONDS * 1000;
      entry = { places, fetchedAt, expiresAt };
      availableInCache = await this.cache.put(key, entry);
    }

    const yandexSearchExpiresAt = Math.min(
      entry.expiresAt,
      Date.now() + LIVE_CARD_MS,
    );
    return entry.places.map((place) => ({
      ...place,
      yandexSearchExpiresAt,
      ...(availableInCache &&
        place.yandexOrganizationId && { yandexCacheRef: key }),
    }));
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
      return {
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
      };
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
