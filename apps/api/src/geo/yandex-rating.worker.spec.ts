import { fetchYandexPlaceDetails } from './yandex-rating.worker';

jest.mock('../config/env', () => ({ env: {} }));

describe('fetchYandexPlaceDetails', () => {
  afterEach(() => jest.restoreAllMocks());

  it('matches scores to the requested branches and skips missing or invalid ratings', async () => {
    const request = jest.spyOn(global, 'fetch').mockResolvedValue(
      Response.json([
        { businessId: '44', rating: 5 },
        {
          businessId: '22',
          rating: null,
          features: { wi_fi: true, breakfast: false, coffee_to_go: 'нет' },
        },
        { businessId: '11', rating: 4.9, description: 'ул. Ленина, 10' },
        { businessId: '33', rating: 6 },
      ]),
    );
    const ids = ['11', '22', '33'];
    expect(await fetchYandexPlaceDetails(ids, 'test')).toEqual(
      new Map([
        ['11', { rating: 4.9, description: null }],
        ['22', { rating: null, description: 'Есть Wi-Fi.' }],
      ]),
    );
    const [, options] = request.mock.calls[0];
    if (typeof options?.body !== 'string')
      throw new Error('Expected JSON body');
    expect(JSON.parse(options.body)).toMatchObject({
      businessIds: ids,
      maxResults: 3,
      includeReviews: false,
    });
  });

  it('reports an upstream failure without including the token', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(null, { status: 403 }));
    await expect(fetchYandexPlaceDetails(['11'], 'test')).rejects.toThrow(
      'Apify HTTP 403',
    );
  });
});
