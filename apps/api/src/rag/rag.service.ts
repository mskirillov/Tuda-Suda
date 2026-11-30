import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Place as PlaceRow } from '@prisma/client';
import {
  CATEGORY_LABELS,
  PlaceCategorySchema,
  type Place,
  type SemanticSearchQuery,
} from '@tuda-suda/contracts';
import { PlacesService } from '../places/places.service';
import { PrismaService } from '../prisma/prisma.service';
import { EmbeddingsService, toVector } from './embeddings.service';

type PlaceToIndex = Pick<
  PlaceRow,
  | 'id'
  | 'name'
  | 'category'
  | 'cuisine'
  | 'city'
  | 'address'
  | 'description'
  | 'updatedAt'
>;

const INDEX_BATCH_SIZE = 50;
const StoredCategorySchema = PlaceCategorySchema.catch('other');

function placeText(place: PlaceToIndex): string {
  const category = StoredCategorySchema.parse(place.category);
  return [
    place.name,
    CATEGORY_LABELS[category],
    place.cuisine.join(', '),
    place.city,
    place.address,
    place.description,
  ]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join('. ');
}

@Injectable()
export class RagService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly embeddings: EmbeddingsService,
    private readonly places: PlacesService,
  ) {}

  async indexMissing(): Promise<number> {
    let indexed = 0;

    for (;;) {
      const places = await this.prisma.$queryRaw<PlaceToIndex[]>`
        SELECT id, name, category, cuisine, city, address, description, "updatedAt"
        FROM "Place"
        WHERE embedding IS NULL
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
        SET embedding = batch.embedding
        FROM (VALUES ${Prisma.join(batch)}) AS batch(id, updated_at, embedding)
        WHERE place.id = batch.id
          AND place."updatedAt" = batch.updated_at
          AND place.embedding IS NULL
      `;
    }
  }

  async search({ q, city, limit }: SemanticSearchQuery): Promise<Place[]> {
    const [embedding] = await this.embeddings.embed([q]);
    const vector = toVector(embedding);

    // Rank the whole city pool so the global HNSW scan cannot miss city matches.
    const rows = city
      ? await this.prisma.$queryRaw<{ id: string }[]>`
          WITH city_places AS MATERIALIZED (
            SELECT id, embedding FROM "Place"
            WHERE embedding IS NOT NULL AND lower(city) = lower(${city})
          )
          SELECT id FROM city_places
          ORDER BY embedding <=> ${vector}::vector
          LIMIT ${limit}
        `
      : await this.prisma.$queryRaw<{ id: string }[]>`
          SELECT id FROM "Place"
          WHERE embedding IS NOT NULL
          ORDER BY embedding <=> ${vector}::vector
          LIMIT ${limit}
        `;

    return this.places.findByIds(rows.map(({ id }) => id));
  }
}
