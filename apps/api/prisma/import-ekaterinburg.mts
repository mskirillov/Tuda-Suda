import { readFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { PlaceSchema } from '@tuda-suda/contracts';
import { z } from 'zod';

const city = 'Екатеринбург';
const CatalogSchema = z
  .array(
    PlaceSchema.pick({
      name: true,
      category: true,
      address: true,
      lat: true,
      lon: true,
      cuisine: true,
      accessible: true,
    }).extend({
      externalId: z.string().regex(/^osm-(node|way|relation)-\d+$/),
      rating: z.number().min(0).max(5),
      description: z.string().trim().min(1),
    }),
  )
  .length(50);

function normalizedName(name: string) {
  return name
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

const prisma = new PrismaClient();

async function importPlaces() {
  const file = new URL('./ekaterinburg-catalog.json', import.meta.url);
  const rows = CatalogSchema.parse(JSON.parse(readFileSync(file, 'utf8')));
  if (new Set(rows.map(({ externalId }) => externalId)).size !== rows.length) {
    throw new Error('В каталоге повторяются ID мест');
  }

  const stored = await prisma.place.findMany({
    where: { city },
    select: { externalId: true, name: true, lat: true, lon: true },
  });
  const knownIds = new Set(stored.map(({ externalId }) => externalId));
  const places = rows.filter(
    (row) =>
      !stored.some(
        (place) =>
          place.externalId !== row.externalId &&
          normalizedName(place.name) === normalizedName(row.name) &&
          Math.abs(place.lat - row.lat) < 0.001 &&
          Math.abs(place.lon - row.lon) < 0.0015,
      ),
  );
  await prisma.$transaction(
    places.map(({ externalId, ...row }) => {
      const data = { ...row, city, source: 'team' };
      return prisma.place.upsert({
        where: { externalId },
        create: { externalId, ...data },
        update: data,
      });
    }),
  );

  const created = places.filter(({ externalId }) => !knownIds.has(externalId));
  console.log(
    `Добавлено: ${created.length}. Обновлено: ${places.length - created.length}. Пропущено дублей: ${rows.length - places.length}.`,
  );
}

void importPlaces()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : 'Ошибка импорта');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
