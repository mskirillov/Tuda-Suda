import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy,
} from '@nestjs/common';
import { YandexOrganizationIdSchema } from '@tuda-suda/contracts';
import { z } from 'zod';
import { env } from '../config/env';
import { PrismaService } from '../prisma/prisma.service';
import { yandexPlaceDescription } from './yandex-place-description';

const BATCH_SIZE = 10;
const POLL_MS = 5 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const PlaceRow = z.object({
  businessId: YandexOrganizationIdSchema,
  rating: z.number().min(1).max(5).nullable().catch(null),
});

export async function fetchYandexPlaceDetails(ids: string[], token: string) {
  const url = new URL(
    'https://api.apify.com/v2/actors/zen-studio~yandex-maps-scraper/run-sync-get-dataset-items',
  );
  url.search = new URLSearchParams({
    fields: 'businessId,rating,features,categories',
    timeout: '120',
    maxTotalChargeUsd: '0.10',
  }).toString();
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      businessIds: ids,
      maxResults: ids.length,
      language: 'ru',
      includeReviews: false,
      enrichBusinessData: false,
      maxPhotos: 0,
      maxPosts: 0,
    }),
    signal: AbortSignal.timeout(130_000),
  });
  if (!response.ok) throw new Error(`Apify HTTP ${response.status}`);
  const rows = z.array(z.unknown()).parse(await response.json());
  const places = new Map<
    string,
    { rating: number | null; description: string | null }
  >();
  for (const row of rows) {
    const parsed = PlaceRow.safeParse(row);
    if (parsed.success && ids.includes(parsed.data.businessId)) {
      const { businessId, rating } = parsed.data;
      const description = yandexPlaceDescription(row);
      if (rating !== null || description)
        places.set(businessId, { rating, description });
    }
  }
  return places;
}

@Injectable()
export class YandexRatingWorker
  implements OnApplicationBootstrap, OnModuleDestroy
{
  private readonly logger = new Logger(YandexRatingWorker.name);
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;

  constructor(private readonly prisma: PrismaService) {}

  onApplicationBootstrap() {
    if (env.APIFY_TOKEN) void this.poll();
  }

  onModuleDestroy() {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async poll() {
    try {
      await this.updateBatch();
    } catch (error) {
      this.logger.warn(
        `Не удалось обновить рейтинги: ${error instanceof Error ? error.message : 'неизвестная ошибка'}`,
      );
    } finally {
      if (!this.stopped) {
        this.timer = setTimeout(() => void this.poll(), POLL_MS);
        this.timer.unref();
      }
    }
  }

  async updateBatch() {
    // Reserve the rows before calling the paid actor. A failed run can retry after one day.
    const retryAt = new Date(Date.now() + DAY_MS);
    const rows = await this.prisma.$queryRaw<{ externalId: string }[]>`
      WITH due AS (
        SELECT id FROM "Place"
        WHERE source = 'yandex' AND "externalId" ~ '^ya-[0-9]{1,20}$'
          AND ("yandexRatingNextCheckAt" IS NULL OR "yandexRatingNextCheckAt" <= CURRENT_TIMESTAMP AT TIME ZONE 'UTC')
        ORDER BY "yandexRatingNextCheckAt" NULLS FIRST, id
        LIMIT ${BATCH_SIZE} FOR UPDATE SKIP LOCKED
      )
      UPDATE "Place" p SET "yandexRatingNextCheckAt" = ${retryAt}
      FROM due WHERE p.id = due.id RETURNING p."externalId"
    `;
    if (!rows.length) return;
    const ids = rows.map(({ externalId }) => externalId.slice(3));
    const places = await fetchYandexPlaceDetails(ids, env.APIFY_TOKEN);
    const checkedAt = new Date();
    const nextCheck = new Date(checkedAt.getTime() + 7 * DAY_MS);
    // Only new description text changes the content used for semantic search.
    await this.prisma.$transaction(
      Array.from(
        places,
        ([id, { rating, description }]) =>
          this.prisma.$executeRaw`
        UPDATE "Place"
        SET rating = COALESCE(${rating}::float8, rating),
            "yandexRatingUpdatedAt" = CASE WHEN ${rating}::float8 IS NULL THEN "yandexRatingUpdatedAt" ELSE ${checkedAt} END,
            "yandexRatingNextCheckAt" = ${rating === null ? retryAt : nextCheck},
            description = CASE WHEN NULLIF(btrim(description), '') IS NULL THEN ${description}::text ELSE description END,
            "updatedAt" = CASE WHEN NULLIF(btrim(description), '') IS NULL AND ${description}::text IS NOT NULL THEN ${checkedAt} ELSE "updatedAt" END
        WHERE source = 'yandex' AND "externalId" = ${'ya-' + id} AND "yandexRatingNextCheckAt" = ${retryAt}
      `,
      ),
    );
    this.logger.log(
      `Получены данные Яндекс Карт для ${places.size} из ${ids.length} мест`,
    );
  }
}
