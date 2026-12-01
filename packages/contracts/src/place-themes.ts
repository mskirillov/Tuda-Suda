import type { PlaceCategory } from './places';

type Theme = { query: RegExp; categories: PlaceCategory[]; terms: string };

const themes: Theme[] = [
  {
    query: /музе[йеяюи]|выставк|галере/iu,
    categories: ['museum'],
    terms: 'музей, галерея, выставка',
  },
  {
    query: /спектакл|балет|(?<![а-яё])театр|на оперу/iu,
    categories: ['theatre'],
    terms: 'театр, спектакль, сцена',
  },
  {
    query: /достопримечательност|памятник|историческ[а-яё]* мест/iu,
    categories: ['monument', 'museum'],
    terms: 'история города, памятник, музей',
  },
  {
    query:
      /культурн[а-яё]*\s+(?:отдых|досуг|программ)|(?:приобщиться к|интересуюсь) культур/iu,
    categories: ['museum', 'theatre', 'monument'],
    terms: 'музей, театр, искусство, достопримечательности',
  },
  {
    query: /погулять|прогуляться|прогулк|отдохнуть на природе/iu,
    categories: ['park', 'monument', 'other'],
    terms: 'парк, сквер, площадь, прогулка на свежем воздухе',
  },
  {
    query: /выпить кофе|кофейн|кофе с десерт|попить кофе/iu,
    categories: ['cafe', 'restaurant'],
    terms: 'кофе, кофейня, кафе',
  },
  {
    query: /поесть|пообедать|поужинать|перекусить|позавтракать/iu,
    categories: ['cafe', 'restaurant', 'bar'],
    terms: 'еда, кухня, блюда',
  },
  {
    query: /выпить пива|крафтов[а-яё]* пив|выпить коктейль/iu,
    categories: ['bar', 'restaurant'],
    terms: 'бар, напитки',
  },
];

export function placeTheme(query: string) {
  if (/(?:^|\s)(?:не|кроме|вместо)\s/iu.test(query)) return undefined;
  const activity = query.split(
    /\s+(?:рядом с|около|возле|недалеко от)\s+/iu,
  )[0];
  const matches = themes.filter((theme) => theme.query.test(activity));
  if (matches.length > 1 && /\sили\s/iu.test(activity)) {
    return {
      categories: [...new Set(matches.flatMap((theme) => theme.categories))],
      terms: matches.map((theme) => theme.terms).join(', '),
    };
  }
  if (/\sили\s/iu.test(activity)) return undefined;
  return matches.length === 1 ? matches[0] : undefined;
}

export function placeConstraints(query: string) {
  const budget = query.match(
    /(?:^|\s)до\s+(\d{1,9}(?:[ \u00a0]\d{3}){0,2})\s*(?:₽|руб)/iu,
  );
  return {
    maxBudget: budget ? Number(budget[1].replace(/\s/g, '')) : undefined,
    kidsFriendly:
      /(?:^|\s)с (?:реб[её]нком|детьми|малышом)(?:$|[^а-яё])/iu.test(query),
  };
}
