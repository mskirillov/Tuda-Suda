import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  isWorkplaceQuery,
  placeTheme,
  placeConstraints,
  workplaceRequirements,
  type Place,
  type SearchPlacesQuery,
  type SemanticSearchQuery,
} from '@tuda-suda/contracts';
import { PlacesService } from '../places/places.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService, toVector } from './embeddings.service';
import { placeText } from './place-text';

type PlaceToIndex = Parameters<typeof placeText>[0] & {
  id: string;
  updatedAt: Date;
};

const INDEX_BATCH_SIZE = 50;
const MAX_COSINE_DISTANCE = 0.7;
const NEAR_DEGREES = 0.15;

type RagSearchQuery = SemanticSearchQuery &
  Omit<SearchPlacesQuery, keyof SemanticSearchQuery>;

function placeFilters(query: RagSearchQuery): Prisma.Sql[] {
  const { city, lat, lon, category, cuisine, maxBudget, minRating } = query;
  const filters: Prisma.Sql[] = [];

  if (city) {
    filters.push(
      Prisma.sql`lower(city COLLATE "und-x-icu") = lower(${city}::text COLLATE "und-x-icu")`,
    );
  } else if (lat !== undefined && lon !== undefined) {
    filters.push(
      Prisma.sql`lat BETWEEN ${lat - NEAR_DEGREES} AND ${lat + NEAR_DEGREES}`,
      Prisma.sql`lon BETWEEN ${lon - NEAR_DEGREES} AND ${lon + NEAR_DEGREES}`,
    );
  }
  if (category) filters.push(Prisma.sql`category = ${category}`);
  if (cuisine)
    filters.push(Prisma.sql`${cuisine.toLowerCase()} = ANY(cuisine)`);
  if (maxBudget !== undefined) {
    filters.push(Prisma.sql`"avgCheck" <= ${maxBudget}`);
  }
  if (minRating !== undefined) filters.push(Prisma.sql`rating >= ${minRating}`);
  if (query.accessible) filters.push(Prisma.sql`accessible IS TRUE`);
  if (query.kidsFriendly) filters.push(Prisma.sql`"kidsFriendly" IS TRUE`);

  return filters;
}

@Injectable()
export class RagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
    private readonly places: PlacesService,
  ) {}

  async indexPlaces(): Promise<number> {
    let indexed = 0;

    for (;;) {
      const places = await this.prisma.$queryRaw<PlaceToIndex[]>`
        SELECT id, name, category, cuisine, city, address, description,
               "avgCheck", accessible, "kidsFriendly", "updatedAt"
        FROM "Place"
        WHERE embedding IS NULL OR "embeddingPlaceUpdatedAt" IS DISTINCT FROM "updatedAt"
        ORDER BY id
        LIMIT ${INDEX_BATCH_SIZE}
      `;
      if (places.length === 0) return indexed;

      const vectors = await this.embeddings.embed(places.map(placeText));
      const batch = places.map(
        (place, index) =>
          Prisma.sql`(${place.id}, ${place.updatedAt}::timestamp, ${toVector(vectors[index])}::vector)`,
      );

      indexed += await this.prisma.$executeRaw`
        UPDATE "Place" AS place
        SET embedding = batch.embedding, "embeddingPlaceUpdatedAt" = batch.updated_at
        FROM (VALUES ${Prisma.join(batch)}) AS batch(id, updated_at, embedding)
        WHERE place.id = batch.id
          AND place."updatedAt" = batch.updated_at
          AND (
            place.embedding IS NULL
            OR place."embeddingPlaceUpdatedAt" IS DISTINCT FROM place."updatedAt"
          )
      `;
    }
  }

  async search(query: RagSearchQuery): Promise<Place[]> {
    const { q, limit } = query;
    const constraints = placeConstraints(q);
    const filters = placeFilters({
      ...query,
      maxBudget:
        constraints.maxBudget === undefined
          ? query.maxBudget
          : Math.min(
              query.maxBudget ?? constraints.maxBudget,
              constraints.maxBudget,
            ),
      kidsFriendly: query.kidsFriendly || constraints.kidsFriendly,
    });
    if (isWorkplaceQuery(q)) {
      const { required, forbidden } = workplaceRequirements(q);
      const details = Prisma.sql`concat_ws('. ', name, description) COLLATE "und-x-icu"`;
      const conditions = [
        ...filters,
        ...required.map(({ source }) => Prisma.sql`${details} ~* ${source}`),
        ...forbidden.map(({ source }) => Prisma.sql`${details} !~* ${source}`),
      ];
      const rows = await this.prisma.$queryRaw<{ id: string }[]>`
        SELECT id FROM "Place"
        WHERE ${Prisma.join(conditions, ' AND ')}
        ORDER BY rating DESC NULLS LAST, id
        LIMIT ${limit}
      `;
      return this.places.findByIds(rows.map(({ id }) => id));
    }

    const theme = placeTheme(q);
    if (theme) {
      filters.push(Prisma.sql`category IN (${Prisma.join(theme.categories)})`);
    }
    const [embedding] = await this.embeddings.embed([
      theme ? `${q}. ${theme.terms}` : q,
    ]);
    const vector = toVector(embedding);
    const distance = Prisma.sql`embedding <=> ${vector}::vector`;
    // Rank all places in a filtered pool so the global HNSW scan cannot miss matches.
    const scopedPool = filters.length
      ? Prisma.sql`
          WITH scoped_places AS MATERIALIZED (
            SELECT id, embedding FROM "Place"
            WHERE embedding IS NOT NULL AND ${Prisma.join(filters, ' AND ')}
          )`
      : Prisma.empty;
    const pool = filters.length
      ? Prisma.sql`scoped_places`
      : Prisma.sql`"Place"`;
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      ${scopedPool}
      SELECT id FROM (
        SELECT id, ${distance} AS distance FROM ${pool}
        WHERE embedding IS NOT NULL
        ORDER BY distance
        LIMIT ${limit}
      ) AS candidates
      WHERE distance <= ${MAX_COSINE_DISTANCE}
      ORDER BY distance, id
    `;

    return this.places.findByIds(rows.map(({ id }) => id));
  }
}
