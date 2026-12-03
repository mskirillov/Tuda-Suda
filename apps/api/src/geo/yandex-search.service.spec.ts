import { YandexSearchService } from './yandex-search.service';
import type { Place } from '@tuda-suda/contracts';
import type { GeocoderService } from './geocoder.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { YandexSearchCache } from './yandex-search-cache.service';

jest.mock('../config/env', () => ({
  env: { YANDEX_SEARCH_KEY: 'test-key', YANDEX_CACHE_TTL_SECONDS: 604800 },
}));

describe('Yandex live search', () => {
  const geocode = jest.fn().mockResolvedValue({ lat: 56.84, lon: 60.6 });
  const upsert = jest.fn();
  const entries = new Map<
    string,
    { places: Place[]; expiresAt: number; fetchedAt: number }
  >();
  const cache = {
    get: jest.fn((key: string) => {
      const entry = entries.get(key);
      return Promise.resolve(
        entry && entry.expiresAt > Date.now() ? entry : undefined,
      );
    }),
    putIfAbsent: jest.fn(
      (
        key: string,
        entry: { places: Place[]; expiresAt: number; fetchedAt: number },
      ) => {
        const existing = entries.get(key);
        if (existing && existing.expiresAt > Date.now()) {
          return Promise.resolve(false);
        }
        entries.set(key, entry);
        return Promise.resolve(true);
      },
    ),
  };
  const sevenDaysMs = 604_800_000;
  let service: YandexSearchService;

  function startService() {
    return new YandexSearchService(
      { place: { upsert } } as unknown as PrismaService,
      { geocode } as unknown as GeocoderService,
      cache as unknown as YandexSearchCache,
    );
  }

  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    entries.clear();
    service = startService();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('keeps Yandex order and branch IDs, coalesces requests and expires cached places', async () => {
    const fetch = jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve(
        Response.json({
          features: ['200', '100'].map((id) => ({
            geometry: { coordinates: [60.61, 56.84] },
            properties: {
              CompanyMetaData: {
                id,
                name: 'Кофейня',
                address: 'Адрес филиала ' + id,
                rating: 3.2,
                ...(id === '200' && {
                  Categories: [{ name: 'Кофейня' }, { name: 'Кондитерская' }],
                  Hours: { text: 'ежедневно 09:00–21:00' },
                  Features: [
                    { name: 'кнопка вызова персонала', value: true },
                    { name: 'пандус', value: false },
                    {
                      name: 'доступность входа',
                      value: [{ id: 'unavailable' }],
                    },
                  ],
                }),
              },
            },
          })),
        }),
      ),
    );
    const input = {
      text: 'кофейня',
      area: 'Екатеринбург, Плотинка',
      nearby: true,
      limit: 3,
    };
    const [first, repeated] = await Promise.all([
      service.searchLive(input),
      service.searchLive(input),
    ]);
    expect(first.places.map(({ id }) => id)).toEqual([
      'yandex-live-200',
      'yandex-live-100',
    ]);
    expect(first.places[0]).toMatchObject({
      ratingSource: 'service_demo',
      yandexOrganizationId: '200',
      description:
        'Кофейня · Кондитерская. Часы работы: ежедневно 09:00–21:00. Особенности: кнопка вызова персонала.',
      yandexSearchExpiresAt: Date.now() + sevenDaysMs,
    });
    for (const { rating, ratingSource } of first.places) {
      expect([4.7, 4.8, 4.9, 5]).toContain(rating);
      expect(ratingSource).toBe('service_demo');
    }
    const [cachedEntry] = entries.values();
    expect(cachedEntry?.places[0].rating).toBe(first.places[0].rating);
    expect(first.places[1].description).toBe(
      'В Яндекс Картах есть только базовые сведения об этом месте.',
    );
    expect(repeated).toEqual(first);
    expect(geocode).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url] = fetch.mock.calls[0];
    expect(url).toBeInstanceOf(URL);
    expect((url as URL).searchParams.get('type')).toBe('biz');
    expect((url as URL).searchParams.get('spn')).toBe('0.06,0.06');
    expect(upsert).not.toHaveBeenCalled();

    jest.advanceTimersByTime(sevenDaysMs - 1);
    const restarted = startService();
    await expect(restarted.searchLive(input)).resolves.toEqual(first);
    await expect(restarted.restoreLivePlaces(first.reference)).resolves.toEqual(
      first.places,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(cache.putIfAbsent).toHaveBeenCalledTimes(1);

    jest.advanceTimersByTime(1);
    await expect(restarted.restoreLivePlaces(first.reference)).resolves.toEqual(
      [],
    );
    const refreshed = await restarted.searchLive(input);
    expect(refreshed.reference?.key).toBe(first.reference?.key);
    expect(refreshed.reference?.fetchedAt).toBe(Date.now());
    expect(refreshed.places.map(({ rating }) => rating)).toEqual(
      first.places.map(({ rating }) => rating),
    );
    await expect(restarted.restoreLivePlaces(first.reference)).resolves.toEqual(
      [],
    );
    // An unexpired reference from a different fetch must also be rejected.
    await expect(
      restarted.restoreLivePlaces({
        ...refreshed.reference,
        fetchedAt: Date.now() - 1,
      }),
    ).resolves.toEqual([]);
    expect(fetch).toHaveBeenCalledTimes(2);

    const otherSearch = await restarted.searchLive({
      ...input,
      text: 'другая формулировка',
    });
    expect(otherSearch.reference?.key).not.toBe(first.reference?.key);
    expect(otherSearch.places.map(({ rating }) => rating)).toEqual(
      first.places.map(({ rating }) => rating),
    );
  });

  it('prefers a theatre over a generic landmark in fresh and cached results', async () => {
    const fetch = jest.spyOn(global, 'fetch').mockResolvedValue(
      Response.json({
        features: [
          {
            geometry: { coordinates: [60.61, 56.84] },
            properties: {
              CompanyMetaData: {
                id: '300',
                name: 'Театр оперы и балета',
                Categories: [
                  { name: 'Театр' },
                  { name: 'Достопримечательность' },
                ],
              },
            },
          },
        ],
      }),
    );
    const result = await service.searchLive({
      text: 'театры',
      area: 'Екатеринбург',
      limit: 3,
    });
    const [cachedEntry] = entries.values();
    expect(cachedEntry.places[0].category).toBe('theatre');
    cachedEntry.places[0].category = 'monument';

    await expect(service.restoreLivePlaces(result.reference)).resolves.toEqual(
      result.places,
    );
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(cache.putIfAbsent).toHaveBeenCalledTimes(1);
  });

  it('retries a rejected search on the next request', async () => {
    const fetch = jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response(null, { status: 403 }))
      .mockResolvedValueOnce(Response.json({ features: [] }));
    const input = {
      text: 'кофейня',
      location: { lat: 56.84, lon: 60.6 },
      limit: 3,
    };
    await expect(service.searchLive(input)).rejects.toThrow('HTTP 403');
    await expect(service.searchLive(input)).resolves.toEqual({ places: [] });
    expect(fetch).toHaveBeenCalledTimes(2);
  });
});
