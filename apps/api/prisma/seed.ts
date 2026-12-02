import { PrismaClient } from '@prisma/client';
import type { Place } from '@tuda-suda/contracts';

type SeedPlace = Pick<
  Place,
  'name' | 'category' | 'city' | 'address' | 'lat' | 'lon' | 'rating'
> &
  Partial<
    Pick<
      Place,
      'cuisine' | 'avgCheck' | 'accessible' | 'kidsFriendly' | 'description'
    >
  > & {
    externalId: string;
  };

const EKB = 'Екатеринбург';
const MSK = 'Москва';
const DEMO = 'Демо-заведение для разработки, не настоящее.';

const places: SeedPlace[] = [
  {
    externalId: 'seed-1',
    name: 'Храм на Крови',
    category: 'monument',
    city: EKB,
    address: 'ул. Толмачёва, 34а',
    lat: 56.8445,
    lon: 60.6098,
    rating: 4.8,
    accessible: true,
    description:
      'Храм на месте дома Ипатьева. Его можно включить в историческую прогулку по Екатеринбургу, чтобы увидеть храмовую архитектуру и познакомиться с историей города.',
  },
  {
    externalId: 'seed-2',
    name: 'Ельцин Центр',
    category: 'museum',
    city: EKB,
    address: 'ул. Бориса Ельцина, 3',
    lat: 56.8446,
    lon: 60.5914,
    rating: 4.8,
    accessible: true,
    kidsFriendly: true,
    description:
      'Музей посвящён новейшей истории России. После экспозиции можно заглянуть в книжный, обсудить увиденное за кофе или посмотреть на набережную.',
  },
  {
    externalId: 'seed-3',
    name: 'Исторический сквер «Плотинка»',
    category: 'park',
    city: EKB,
    address: 'пр. Ленина',
    lat: 56.838,
    lon: 60.6035,
    rating: 4.7,
    accessible: true,
    kidsFriendly: true,
    description: 'Исторический сквер у плотины на реке Исети. Здесь можно встретиться у воды, пройтись вдоль реки и включить плотину в пешую прогулку по городу.',
  },
  {
    externalId: 'seed-4',
    name: 'Смотровая «Высоцкий»',
    category: 'other',
    city: EKB,
    address: 'ул. Малышева, 51',
    lat: 56.8357,
    lon: 60.6146,
    rating: 4.7,
    accessible: true,
    description: 'Со смотровой площадки видна панорама Екатеринбурга. Подойдёт, если хочется посмотреть на город с высоты и сделать фотографии городских видов.',
  },
  {
    externalId: 'seed-5',
    name: 'Театр оперы и балета',
    category: 'theatre',
    city: EKB,
    address: 'пр. Ленина, 46а',
    lat: 56.8393,
    lon: 60.6166,
    rating: 4.9,
    description: 'В историческом здании театра ставят классические оперы и балеты. Сюда можно выбраться на спектакль, послушать оперу или провести вечер за просмотром балетной постановки.',
  },
  {
    externalId: 'seed-6',
    name: 'Мтацминда (демо)',
    category: 'restaurant',
    city: EKB,
    address: 'ул. Вайнера, 10',
    lat: 56.8352,
    lon: 60.6011,
    rating: 4.7,
    cuisine: ['georgian'],
    avgCheck: 1800,
    kidsFriendly: true,
    description: `${DEMO} В грузинском ресторане подают хинкали, горячие блюда и хачапури по-аджарски. В уютном зале можно поужинать вдвоём или собраться с семьёй за общим столом.`,
  },
  {
    externalId: 'seed-7',
    name: 'Хинкальная у Плотинки (демо)',
    category: 'restaurant',
    city: EKB,
    address: 'ул. Горького, 7',
    lat: 56.8371,
    lon: 60.6063,
    rating: 4.5,
    cuisine: ['georgian'],
    avgCheck: 1200,
    description: `${DEMO} В хинкальной можно взять грузинские хинкали с собой. Подойдёт, если хочется забрать горячий обед навынос или перекусить по пути к Плотинке.`,
  },
  {
    externalId: 'seed-8',
    name: 'Траттория «Урал» (демо)',
    category: 'restaurant',
    city: EKB,
    address: 'ул. 8 Марта, 12',
    lat: 56.8364,
    lon: 60.5995,
    rating: 4.4,
    cuisine: ['italian'],
    avgCheck: 1600,
    kidsFriendly: true,
    description: `${DEMO} В траттории готовят пасту и пиццу из дровяной печи. Сюда можно прийти на итальянский обед с ребёнком. Для малышей есть детские порции и стульчики.`,
  },
  {
    externalId: 'seed-9',
    name: 'Бар «Малахит» (демо)',
    category: 'bar',
    city: EKB,
    address: 'ул. Малышева, 36',
    lat: 56.8361,
    lon: 60.6039,
    rating: 4.8,
    avgCheck: 2200,
    description: `${DEMO} В баре смешивают авторские коктейли. Из зала открывается вид на город, а тихая музыка позволяет спокойно поговорить за напитком. Подойдёт для свидания.`,
  },
  {
    externalId: 'seed-10',
    name: 'Пивной бар «Уральский хмель» (демо)',
    category: 'bar',
    city: EKB,
    address: 'ул. Радищева, 6',
    lat: 56.8331,
    lon: 60.5987,
    rating: 4.6,
    avgCheck: 1500,
    description: `${DEMO} В пивном баре наливают крафтовое пиво и показывают футбол на экранах. Сюда можно прийти компанией, чтобы посмотреть матч и поболеть за свою команду.`,
  },
  {
    externalId: 'seed-11',
    name: 'Кофейня «Рябина» (демо)',
    category: 'cafe',
    city: EKB,
    address: 'ул. Пушкина, 9',
    lat: 56.8399,
    lon: 60.6075,
    rating: 4.6,
    avgCheck: 600,
    accessible: true,
    kidsFriendly: true,
    description: `${DEMO} В кофейне есть тихий зал для работы с ноутбуком, Wi-Fi и розетки у столов. Можно сесть за код, заняться учёбой или поработать удалённо. В перерыве — кофе и десерт.`,
  },
  {
    externalId: 'seed-12',
    name: 'Красная площадь',
    category: 'monument',
    city: MSK,
    address: 'Красная площадь',
    lat: 55.7539,
    lon: 37.6208,
    rating: 4.9,
    accessible: true,
    kidsFriendly: true,
    description:
      'На главной площади Москвы можно за одну прогулку увидеть Кремль, ГУМ и собор Василия Блаженного. Подойдёт для первого знакомства с городом и фотографий московской архитектуры.',
  },
  {
    externalId: 'seed-13',
    name: 'Третьяковская галерея',
    category: 'museum',
    city: MSK,
    address: 'Лаврушинский пер., 10',
    lat: 55.7414,
    lon: 37.6207,
    rating: 4.9,
    accessible: true,
    kidsFriendly: true,
    description: 'В галерее собрано русское изобразительное искусство. Сюда можно прийти посмотреть картины, познакомиться с русской живописью и провести часть дня в художественном музее.',
  },
  {
    externalId: 'seed-14',
    name: 'Парк Горького',
    category: 'park',
    city: MSK,
    address: 'ул. Крымский Вал, 9',
    lat: 55.7298,
    lon: 37.6031,
    rating: 4.8,
    accessible: true,
    kidsFriendly: true,
    description:
      'Большой парк у реки для прогулок на свежем воздухе. Можно пройтись пешком у воды или выбрать велосипедную прогулку.',
  },
  {
    externalId: 'seed-15',
    name: 'Сулико (демо)',
    category: 'restaurant',
    city: MSK,
    address: 'ул. Остоженка, 5',
    lat: 55.7425,
    lon: 37.6012,
    rating: 4.6,
    cuisine: ['georgian'],
    avgCheck: 1900,
    description: `${DEMO} В грузинском ресторане можно совместить ужин с живой музыкой. Подойдёт для вечера, когда хочется послушать выступление за столиком и попробовать блюда грузинской кухни.`,
  },
];

const prisma = new PrismaClient();

async function seedPlaces(): Promise<void> {
  const rows = places.map((place) => ({
    cuisine: [],
    avgCheck: null,
    accessible: null,
    kidsFriendly: null,
    description: null,
    ...place,
    source: 'seed',
  }));

  if (process.argv.includes('--missing-only')) {
    const { count } = await prisma.place.createMany({
      data: rows,
      skipDuplicates: true,
    });
    console.log(`Добавлено стартовых мест: ${count}`);
    return;
  }

  const operations = rows.map(({ externalId, ...data }) =>
    prisma.place.upsert({
      where: { externalId },
      create: { ...data, externalId },
      update: data,
    }),
  );
  await prisma.$transaction(operations);
  console.log(`Готово. Стартовых мест: ${places.length}`);
}

void seedPlaces()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
