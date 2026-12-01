import {
  CATEGORY_LABELS,
  placeTheme,
  placeConstraints,
  isWorkplaceQuery,
  workplaceRequirements,
  type Place,
} from '@tuda-suda/contracts';

const defaults = {
  city: 'Екатеринбург',
  cuisine: [],
  avgCheck: null,
  accessible: null,
  kidsFriendly: null,
};

export const MOCK_PLACES: Place[] = [
  {
    ...defaults,
    id: 'm1',
    name: 'Храм на Крови',
    category: 'monument',
    address: 'ул. Толмачёва, 34а',
    lat: 56.8445,
    lon: 60.6098,
    rating: 4.8,
    accessible: true,
    description: 'Храм на месте дома Ипатьева, одна из достопримечательностей города.',
  },
  {
    ...defaults,
    id: 'm2',
    name: 'Ельцин Центр',
    category: 'museum',
    address: 'ул. Бориса Ельцина, 3',
    lat: 56.8446,
    lon: 60.5914,
    rating: 4.8,
    kidsFriendly: true,
    description: 'Музей новейшей истории России, кафе, книжный и вид на набережную.',
  },
  {
    ...defaults,
    id: 'm3',
    name: 'Мтацминда (демо)',
    category: 'restaurant',
    cuisine: ['georgian'],
    address: 'ул. Вайнера, 10',
    lat: 56.8352,
    lon: 60.6011,
    rating: 4.7,
    avgCheck: 1800,
    description: 'Демо-заведение. Хинкали, хачапури по-аджарски и горячие блюда. Уютный зал для ужина вдвоём или с семьёй.',
  },
  {
    ...defaults,
    id: 'm4',
    name: 'Бар «Малахит» (демо)',
    category: 'bar',
    address: 'ул. Малышева, 36',
    lat: 56.8361,
    lon: 60.6039,
    rating: 4.8,
    avgCheck: 2200,
    description: 'Демо-заведение. Авторские коктейли, тихая музыка и вид на город. Подходит для свидания и спокойного разговора.',
  },
  {
    ...defaults,
    id: 'm5',
    name: 'Исторический сквер «Плотинка»',
    category: 'park',
    address: 'пр. Ленина',
    lat: 56.838,
    lon: 60.6035,
    rating: 4.7,
    accessible: true,
    kidsFriendly: true,
    description: 'Место для прогулок и встреч у плотины на Исети.',
  },
  {
    ...defaults,
    id: 'm6',
    name: 'Театр оперы и балета',
    category: 'theatre',
    address: 'пр. Ленина, 46а',
    lat: 56.8393,
    lon: 60.6166,
    rating: 4.9,
    description: 'Историческое здание, классическая опера и балет.',
  },
  {
    ...defaults,
    id: 'm7',
    name: 'Кофейня «Рябина» (демо)',
    category: 'cafe',
    address: 'ул. Пушкина, 9',
    lat: 56.8399,
    lon: 60.6075,
    rating: 4.6,
    avgCheck: 600,
    accessible: true,
    kidsFriendly: true,
    description: 'Демо-заведение. Кофе и десерты. Тихий зал для работы с ноутбуком, Wi-Fi и розетки у столов.',
  },
];

export function searchMockPlaces(query: string, places: Place[]): Place[] {
  const { maxBudget, kidsFriendly } = placeConstraints(query);
  places = places.filter((place) =>
    (!kidsFriendly || place.kidsFriendly === true) &&
    (maxBudget === undefined || (place.avgCheck !== null && place.avgCheck <= maxBudget)),
  );
  if (isWorkplaceQuery(query)) {
    const { required, forbidden } = workplaceRequirements(query);
    return places
      .filter(({ name, description }) => {
        const details = [name, description].filter(Boolean).join('. ');
        return (
          required.every((pattern) => pattern.test(details)) &&
          forbidden.every((pattern) => !pattern.test(details))
        );
      })
      .sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
  }

  const theme = placeTheme(query);
  const candidates = theme ? places.filter((place) => theme.categories.includes(place.category)) : places;
  const words = (query.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(
    (word) => word.length >= 3 && !STOP_WORDS.has(word),
  );
  return candidates
    .map((place) => {
      const text = [place.name, CATEGORY_LABELS[place.category], place.description]
        .join(' ')
        .toLowerCase();
      const score = words.reduce((total, word) => {
        if (text.includes(word)) return total + 2;
        const stem = word.replace(/(?:ия|ие|ию|ием|ях|ами)$/u, '');
        return total + Number(stem !== word && stem.length >= 5 && text.includes(stem));
      }, 0);
      return { place, score };
    })
    .filter(({ score }) => score > 0 || theme !== undefined)
    .sort((a, b) => b.score - a.score)
    .map(({ place }) => place);
}

const STOP_WORDS = new Set([
  'где', 'для', 'ищу', 'как', 'куда', 'место', 'места', 'можно', 'найди',
  'пожалуйста', 'покажи', 'хочу', 'что', 'чтобы', 'это',
]);
