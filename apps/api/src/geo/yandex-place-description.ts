import { z } from 'zod';

const PlaceFacts = z.object({
  features: z.record(z.unknown()).catch({}),
  categories: z.array(z.string()).catch([]),
});

export function yandexPlaceDescription(row: unknown): string | null {
  const parsed = PlaceFacts.safeParse(row);
  if (!parsed.success) return null;
  const { features, categories } = parsed.data;
  const services = [
    ['breakfast', 'Подают завтраки.'],
    ['coffee_to_go', 'Можно взять кофе с собой.'],
    ['wi_fi', 'Есть Wi-Fi.'],
    ['possible_with_laptop', 'Можно работать с ноутбуком.'],
    ['summer_terrace', 'Есть летняя веранда.'],
  ] as const;
  const facts = services
    .filter(([key]) => features[key] === true)
    .map(([, sentence]) => sentence);
  if (facts.length) return facts.join(' ');

  const types = [
    ...new Set(categories.map((type) => type.trim()).filter(Boolean)),
  ];
  return types.length > 1
    ? `Категории в Яндекс Картах — ${types.slice(0, 3).join(', ')}.`
    : null;
}
