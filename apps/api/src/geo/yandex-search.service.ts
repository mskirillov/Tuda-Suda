import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import type { ImportPlacesBody, PlaceCategory } from '@tuda-suda/contracts';
import { z } from 'zod';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { GeocoderService } from './geocoder.service';
import { fetchYandex } from './yandex-response';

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
        CompanyMetaData: z.object({
          id: z.string().min(1),
          name: z.string().min(1),
          address: z.string().optional(),
          Categories: z.array(z.object({ name: z.string() })).optional(),
        }),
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

@Injectable()
export class YandexSearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly geocoder: GeocoderService,
  ) {}

  async importPlaces({
    text,
    city,
  }: ImportPlacesBody): Promise<{ saved: number }> {
    if (!env.YANDEX_SEARCH_KEY) {
      throw new ServiceUnavailableException('Не задан YANDEX_SEARCH_KEY');
    }

    const center = await this.geocoder.geocode(city);
    const url = new URL('https://search-maps.yandex.ru/v1/');
    url.search = new URLSearchParams({
      apikey: env.YANDEX_SEARCH_KEY,
      text,
      type: 'biz',
      lang: 'ru_RU',
      ll: `${center.lon},${center.lat}`,
      spn: '0.3,0.3',
      rspn: '1',
      results: String(IMPORT_LIMIT),
    }).toString();

    const data = await fetchYandex(
      url,
      SearchResponse,
      8000,
      'Поиск организаций',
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
}
