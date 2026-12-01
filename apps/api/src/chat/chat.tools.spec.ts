import { Test } from '@nestjs/testing';
import { GeocoderService } from '../geo/geocoder.service';
import { PlacesService } from '../places/places.service';
import { RagService } from '../rag/rag.service';
import { LocalChatTools } from './chat.tools';

jest.mock('../config/env', () => ({ env: {} }));

describe(LocalChatTools.name, () => {
  const search = jest.fn().mockResolvedValue([]);
  const searchByMeaning = jest.fn().mockResolvedValue([]);
  let tools: LocalChatTools;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      providers: [
        LocalChatTools,
        { provide: PlacesService, useValue: { search } },
        { provide: RagService, useValue: { search: searchByMeaning } },
        { provide: GeocoderService, useValue: {} },
      ],
    }).compile();
    tools = module.get(LocalChatTools);
  });

  it('uses the workplace request even if the model omits the description', async () => {
    const q = 'место для вайбкодинга с розетками';
    const filters = { city: 'Екатеринбург', maxBudget: 800, limit: 3 };

    await expect(
      tools.execute('search_places', filters, undefined, q),
    ).resolves.toEqual({ places: [], output: [] });
    expect(searchByMeaning).toHaveBeenCalledWith({ ...filters, q });
    expect(search).not.toHaveBeenCalled();
  });

  it('uses structured search for category-only requests', async () => {
    await tools.execute('search_places', { category: 'museum' });

    expect(search).toHaveBeenCalledWith({ category: 'museum', limit: 10 });
    expect(searchByMeaning).not.toHaveBeenCalled();
  });

  it('treats a repeated city as a filter and keeps the requirement for children', async () => {
    const filters = { city: 'Москва', kidsFriendly: true };
    await tools.execute('search_places', { ...filters, q: 'москва' });

    expect(search).toHaveBeenCalledWith({ ...filters, limit: 10 });
    expect(searchByMeaning).not.toHaveBeenCalled();
  });

  it('passes catalog facts to the assistant alongside the description', async () => {
    search.mockResolvedValueOnce([
      {
        id: 'place-1',
        cuisine: ['italian'],
        avgCheck: 1600,
        accessible: null,
        kidsFriendly: true,
        description: 'Пицца и детские порции.',
      },
    ]);

    const result = await tools.execute('search_places', {
      category: 'restaurant',
    });
    expect(result.output).toEqual([
      expect.objectContaining({
        cuisine: ['italian'],
        avgCheck: 1600,
        accessible: null,
        kidsFriendly: true,
        description: 'Пицца и детские порции.',
      }),
    ]);
  });
});
