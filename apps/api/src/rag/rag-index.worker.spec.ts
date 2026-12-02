import { Test } from '@nestjs/testing';
import { env } from '../config/env';
import { RagIndexWorker } from './rag-index.worker';
import { RagService } from './rag.service';

jest.mock('../config/env', () => ({
  env: { RAG_AUTO_INDEX: true, OPENAI_API_KEY: 'test-key' },
}));

describe(RagIndexWorker.name, () => {
  const indexPlaces = jest.fn<Promise<number>, []>();
  let worker: RagIndexWorker;

  beforeEach(async () => {
    jest.useFakeTimers();
    indexPlaces.mockReset().mockResolvedValue(0);
    env.OPENAI_API_KEY = 'test-key';
    const module = await Test.createTestingModule({
      providers: [
        RagIndexWorker,
        { provide: RagService, useValue: { indexPlaces } },
      ],
    }).compile();
    worker = module.get(RagIndexWorker);
  });

  afterEach(() => {
    worker.onModuleDestroy();
    jest.useRealTimers();
  });

  it('indexes on startup and picks up later changes', async () => {
    worker.onApplicationBootstrap();
    expect(indexPlaces).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(60_000);
    expect(indexPlaces).toHaveBeenCalledTimes(2);
  });

  it('waits for the active run, retries after errors and stops on shutdown', async () => {
    let fail!: (error: Error) => void;
    indexPlaces.mockReturnValueOnce(
      new Promise((_, reject) => {
        fail = reject;
      }),
    );
    worker.onApplicationBootstrap();

    await jest.advanceTimersByTimeAsync(120_000);
    expect(indexPlaces).toHaveBeenCalledTimes(1);
    fail(new Error('провайдер временно недоступен'));

    await jest.advanceTimersByTimeAsync(60_000);
    expect(indexPlaces).toHaveBeenCalledTimes(2);

    worker.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(60_000);
    expect(indexPlaces).toHaveBeenCalledTimes(2);
  });

  it('skips indexing without credentials', () => {
    env.OPENAI_API_KEY = '';
    worker.onApplicationBootstrap();
    expect(indexPlaces).not.toHaveBeenCalled();
  });
});
