import { CATEGORY_LABELS, PlaceCategorySchema } from '@tuda-suda/contracts';
import type { Place } from '@prisma/client';

type PlaceTextFields = Pick<
  Place,
  | 'name'
  | 'category'
  | 'cuisine'
  | 'city'
  | 'address'
  | 'description'
  | 'avgCheck'
  | 'accessible'
  | 'kidsFriendly'
>;

const StoredCategorySchema = PlaceCategorySchema.catch('other');
const CUISINE_LABELS = new Map([
  ['georgian', 'грузинская'],
  ['italian', 'итальянская'],
  ['japanese', 'японская'],
  ['uzbek', 'узбекская'],
  ['russian', 'русская'],
  ['caucasian', 'кавказская'],
]);

export function placeText(place: PlaceTextFields): string {
  const category = StoredCategorySchema.parse(place.category);
  const cuisine = place.cuisine
    .map((code) => CUISINE_LABELS.get(code.toLowerCase()) ?? code)
    .join(', ');

  return [
    place.name,
    CATEGORY_LABELS[category],
    place.description,
    cuisine && `Кухня: ${cuisine}`,
    place.avgCheck != null && `Средний чек: ${place.avgCheck} ₽`,
    place.accessible === true && 'Отмечена доступная среда',
    place.kidsFriendly === true && 'Подходит для посещения с детьми',
    place.city,
    place.address,
  ]
    .flatMap((part) => (part && part.trim() ? [part.trim()] : []))
    .join('. ');
}
