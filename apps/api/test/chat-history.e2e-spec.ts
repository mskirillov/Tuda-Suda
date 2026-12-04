import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import {
  CHAT_SUGGESTIONS,
  ChatResponseSchema,
  ConversationSchema,
  ConversationSummarySchema,
  type Place,
} from '@tuda-suda/contracts';
import type { ChatCompletionMessageParam } from 'openai/resources/chat/completions';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { z } from 'zod';
import { AppModule } from '../src/app.module';
import { CHAT_SCOPE_REPLY } from '../src/chat/chat-scope';
import { CHAT_TOOLS, type ToolResult } from '../src/chat/chat.tools';
import { LlmService } from '../src/chat/llm.service';
import {
  YANDEX_SEARCH_TOOL,
  YANDEX_SEARCH_UNAVAILABLE,
} from '../src/chat/yandex-search.tool';
import { HttpErrorFilter } from '../src/common/http-error.filter';
import { YandexRatingWorker } from '../src/geo/yandex-rating.worker';
import { YandexSearchService } from '../src/geo/yandex-search.service';
import { PrismaService } from '../src/prisma/prisma.service';
import { RagIndexWorker } from '../src/rag/rag-index.worker';

const place: Place = {
  id: 'coffee',
  name: 'Coffee Roast',
  category: 'cafe',
  cuisine: [],
  address: 'Толмачёва, 25',
  city: 'Екатеринбург',
  lat: 56.84,
  lon: 60.61,
  rating: 4.9,
  ratingSource: 'yandex',
  avgCheck: null,
  accessible: null,
  kidsFriendly: null,
  description: 'Подают завтраки.',
};

describe('Chat history (e2e)', () => {
  let app: INestApplication<App>;
  const users: string[] = [];
  const guestConversations: string[] = [];
  const complete = jest.fn((messages: ChatCompletionMessageParam[]) =>
    messages.at(-1)?.role === 'tool'
      ? { role: 'assistant', content: 'Вот кофейня.' }
      : {
          role: 'assistant',
          content: null,
          tool_calls: [
            {
              id: 'search',
              type: 'function',
              function: { name: 'search_places', arguments: '{}' },
            },
          ],
        },
  );
  const execute = jest.fn((): ToolResult => ({
    output: [place],
    places: [place],
  }));

  const restoreLivePlaces = jest.fn<Promise<Place[]>, [unknown]>();

  async function startApp() {
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(LlmService)
      .useValue({ complete })
      .overrideProvider(CHAT_TOOLS)
      .useValue({
        listDefinitions: () => [],
        execute,
      })
      .overrideProvider(YandexSearchService)
      .useValue({ restoreLivePlaces })
      .overrideProvider(YandexRatingWorker)
      .useValue({})
      .overrideProvider(RagIndexWorker)
      .useValue({})
      .compile();
    const instance = module.createNestApplication<INestApplication<App>>();
    instance.useGlobalFilters(new HttpErrorFilter());
    await instance.init();
    return instance;
  }

  async function createUser() {
    const { id } = await app.get(PrismaService).user.create({
      data: {
        email: `${randomUUID()}@chat-history.test`,
        name: 'History test',
        passwordHash: 'test',
      },
    });
    users.push(id);
    return app.get(JwtService).sign({ sub: id });
  }

  beforeEach(async () => {
    complete.mockClear();
    execute.mockClear();
    restoreLivePlaces.mockReset().mockResolvedValue([]);
    app = await startApp();
  });

  afterEach(async () => {
    const db = app.get(PrismaService);
    try {
      await db.$transaction([
        db.user.deleteMany({ where: { id: { in: users.splice(0) } } }),
        db.conversation.deleteMany({
          where: { id: { in: guestConversations.splice(0) }, userId: null },
        }),
      ]);
    } finally {
      await app.close();
    }
  });

  it.each([
    'Найди кофейни в нашем каталоге.',
    'Расскажи, где в Екатеринбурге можно послушать стихи.',
  ])(
    'sends a travel request to the model and its tools: %s',
    async (message) => {
      const owner = await createUser();
      const result = await request(app.getHttpServer())
        .post('/chat')
        .auth(owner, { type: 'bearer' })
        .send({ message })
        .expect(200);
      const answer = ChatResponseSchema.parse(result.body);
      expect(answer.reply).toBe('Вот кофейня.');
      expect(answer.places).toEqual([place]);
      expect(complete).toHaveBeenCalledTimes(2);
      expect(
        complete.mock.calls[0][0].find(({ role }) => role === 'user'),
      ).toEqual({
        role: 'user',
        content: message,
      });
      expect(execute).toHaveBeenCalledWith(
        'search_places',
        {},
        undefined,
        message,
      );
    },
  );

  it.each([
    [CHAT_SUGGESTIONS[0], 'музей'],
    [CHAT_SUGGESTIONS[1], 'парк'],
    [CHAT_SUGGESTIONS[2], 'кафе'],
    [CHAT_SUGGESTIONS[3], 'театр'],
    ['в каких парках погулять в Екатеринбурге', 'парк'],
  ])('uses the model with Yandex search for %s', async (message, text) => {
    const owner = await createUser();
    const name = YANDEX_SEARCH_TOOL.function.name;
    const args = { text, area: 'Екатеринбург' };
    const livePlace = { ...place, yandexSearchExpiresAt: Date.now() + 60_000 };
    const directReply = 'Вот что нашлось в Яндекс Картах.';
    complete.mockReturnValueOnce({
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: 'yandex',
          type: 'function',
          function: { name, arguments: JSON.stringify(args) },
        },
      ],
    });
    execute.mockReturnValueOnce({ output: null, places: [livePlace], directReply });

    const result = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ message })
      .expect(200);
    expect(ChatResponseSchema.parse(result.body)).toMatchObject({
      reply: directReply,
      places: [livePlace],
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(complete).toHaveBeenCalledWith(
      expect.arrayContaining([{ role: 'user', content: message }]),
      [YANDEX_SEARCH_TOOL],
      { type: 'function', function: { name } },
    );
    expect(execute).toHaveBeenCalledTimes(1);
    expect(execute).toHaveBeenCalledWith(name, args, undefined, message);
  });

  it('does not silently search the catalog when the model skips Yandex for a suggestion', async () => {
    const owner = await createUser();
    const result = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ message: CHAT_SUGGESTIONS[1] })
      .expect(200);
    expect(ChatResponseSchema.parse(result.body)).toMatchObject({
      reply: YANDEX_SEARCH_UNAVAILABLE,
      places: [],
    });
    expect(complete).toHaveBeenCalledTimes(1);
    expect(execute).not.toHaveBeenCalled();
  });

  it.each([
    'расскажи анекдот',
    'расскажи стихотворение',
    'Пожалуйста, можешь написать мне короткое стихотворение?',
  ])('redirects an off-topic creative request: %s', async (message) => {
    const owner = await createUser();
    const result = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ message })
      .expect(200);
    const answer = ChatResponseSchema.parse(result.body);
    expect(answer.reply).toBe(CHAT_SCOPE_REPLY);
    expect(answer.places).toEqual([]);
    expect(complete).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
  });

  it('restores a conversation after restarting the API and restricts access to the owner', async () => {
    const owner = await createUser();
    const other = await createUser();
    const first = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ message: 'Посоветуй кофейню' })
      .expect(200);
    const { conversationId } = ChatResponseSchema.parse(first.body);
    const path = `/chat/conversations/${conversationId}`;

    await app.close();
    app = await startApp();
    await request(app.getHttpServer()).get('/chat/conversations').expect(401);
    await request(app.getHttpServer()).get(path).expect(404);
    await request(app.getHttpServer())
      .get(path)
      .auth(other, { type: 'bearer' })
      .expect(404);
    await request(app.getHttpServer())
      .post('/chat')
      .auth(other, { type: 'bearer' })
      .send({ conversationId, message: 'Продолжим' })
      .expect(404);

    const list = await request(app.getHttpServer())
      .get('/chat/conversations')
      .auth(owner, { type: 'bearer' })
      .expect(200);
    expect(z.array(ConversationSummarySchema).parse(list.body)).toEqual([
      expect.objectContaining({
        id: conversationId,
        title: 'Посоветуй кофейню',
      }),
    ]);

    complete.mockClear();
    const second = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ conversationId, message: 'А где она?' })
      .expect(200);
    expect(ChatResponseSchema.parse(second.body).conversationId).toBe(
      conversationId,
    );
    expect(complete.mock.calls[0][0].slice(1, 4)).toEqual([
      { role: 'user', content: 'Посоветуй кофейню' },
      { role: 'assistant', content: 'Вот кофейня.' },
      { role: 'user', content: 'А где она?' },
    ]);

    const history = await request(app.getHttpServer())
      .get(path)
      .auth(owner, { type: 'bearer' })
      .expect(200);
    const { messages } = ConversationSchema.parse(history.body);
    expect(messages.map(({ role }) => role)).toEqual([
      'user',
      'assistant',
      'user',
      'assistant',
    ]);
    expect(messages[1].places).toEqual([place]);
  });

  it('keeps only the 30 most recently active conversations for each account', async () => {
    const owner = await createUser();
    const other = await createUser();
    const jwt = app.get(JwtService);
    const { sub: ownerId } = jwt.verify<{ sub: string }>(owner);
    const { sub: otherId } = jwt.verify<{ sub: string }>(other);
    const db = app.get(PrismaService);
    const ids = Array.from({ length: 31 }, () => randomUUID());
    const baseTime = Date.now() - 60_000;
    const otherConversation = await db.conversation.create({
      data: { userId: otherId, title: 'Other account' },
    });
    await db.conversation.createMany({
      data: ids.map((id, index) => ({
        id,
        userId: ownerId,
        title: `Conversation ${index}`,
        updatedAt: new Date(baseTime + index * 1000),
      })),
    });
    await db.chatMessage.createMany({
      data: ids.map((conversationId) => ({
        conversationId,
        role: 'user',
        content: 'Old message',
      })),
    });

    const send = (conversationId?: string) =>
      request(app.getHttpServer())
        .post('/chat')
        .auth(owner, { type: 'bearer' })
        .send({ conversationId, message: 'New message' })
        .expect(200);

    await send(ids[0]);
    const created = await Promise.all([send(), send()]);
    const newIds = created.map(
      ({ body }) => ChatResponseSchema.parse(body).conversationId,
    );
    const kept = await db.conversation.findMany({
      where: { userId: ownerId },
      select: { id: true },
    });
    expect(kept).toHaveLength(30);
    expect(new Set(kept.map(({ id }) => id))).toEqual(
      new Set([ids[0], ...ids.slice(4), ...newIds]),
    );
    expect(
      await db.chatMessage.count({
        where: { conversationId: { in: ids.slice(1, 4) } },
      }),
    ).toBe(0);
    expect(
      await db.chatMessage.count({ where: { conversationId: ids[0] } }),
    ).toBe(3);

    await request(app.getHttpServer())
      .get(`/chat/conversations/${ids[1]}`)
      .auth(owner, { type: 'bearer' })
      .expect(404);
    await request(app.getHttpServer())
      .get(`/chat/conversations/${otherConversation.id}`)
      .auth(other, { type: 'bearer' })
      .expect(200);
  });

  it('keeps guest conversations accessible by ID and rejects an invalid token', async () => {
    await request(app.getHttpServer())
      .post('/chat')
      .auth('invalid', { type: 'bearer' })
      .send({ message: 'Привет' })
      .expect(401);
    const result = await request(app.getHttpServer())
      .post('/chat')
      .send({ message: 'Привет' })
      .expect(200);
    const { conversationId } = ChatResponseSchema.parse(result.body);
    guestConversations.push(conversationId);
    const history = await request(app.getHttpServer())
      .get(`/chat/conversations/${conversationId}`)
      .expect(200);
    expect(ConversationSchema.parse(history.body).messages).toHaveLength(2);
  });

  it('blocks the eleventh message before calling the model and counts each user separately', async () => {
    const owner = await createUser();
    const other = await createUser();
    const send = (token: string) =>
      request(app.getHttpServer())
        .post('/chat')
        .auth(token, { type: 'bearer' })
        .send({ message: 'Посоветуй кофейню' });
    for (let i = 0; i < 10; i += 1) await send(owner).expect(200);
    await send(owner).expect(429).expect('Retry-After', /^\d+$/);
    expect(complete).toHaveBeenCalledTimes(20);
    await send(other).expect(200);
  });

  it('restores cached Yandex cards in history and keeps only the reference in PostgreSQL', async () => {
    const owner = await createUser();
    const yandexPlacesRef = { key: 'a'.repeat(64), fetchedAt: Date.now() };
    const livePlace = {
      ...place,
      name: 'Филиал из живого поиска',
      yandexSearchExpiresAt: yandexPlacesRef.fetchedAt + 604_800_000,
      yandexCacheRef: yandexPlacesRef.key,
    };
    complete.mockReturnValueOnce({
      role: 'assistant',
      content: null,
      tool_calls: [
        {
          id: 'yandex',
          type: 'function',
          function: {
            name: YANDEX_SEARCH_TOOL.function.name,
            arguments: '{"text":"кофейня","area":"Екатеринбург"}',
          },
        },
      ],
    });
    execute.mockReturnValueOnce({
      output: null,
      places: [livePlace],
      yandexPlacesRef,
      directReply: 'Вот что нашлось в Яндекс Картах.',
    });

    const result = await request(app.getHttpServer())
      .post('/chat')
      .auth(owner, { type: 'bearer' })
      .send({ message: 'Найди кофейню в Екатеринбурге' })
      .expect(200)
      .expect('Cache-Control', 'private, no-store');
    const { conversationId, places, reply } = ChatResponseSchema.parse(
      result.body,
    );
    expect(places).toEqual([livePlace]);
    expect(result.body).not.toHaveProperty('yandexPlacesRef');
    const stored = await app.get(PrismaService).chatMessage.findFirst({
      where: { conversationId, role: 'assistant' },
      select: { places: true, yandexPlacesRef: true },
    });
    expect(stored).toEqual({ places: [], yandexPlacesRef });

    await app.close();
    app = await startApp();
    const readHistory = () =>
      request(app.getHttpServer())
        .get(`/chat/conversations/${conversationId}`)
        .auth(owner, { type: 'bearer' })
        .expect(200);

    restoreLivePlaces.mockResolvedValueOnce([livePlace]);
    const history = await readHistory();
    expect(ConversationSchema.parse(history.body).messages[1]).toMatchObject({
      content: reply,
      places: [livePlace],
    });
    expect(restoreLivePlaces).toHaveBeenCalledWith(yandexPlacesRef);

    const expired = await readHistory();
    expect(ConversationSchema.parse(expired.body).messages[1]).toMatchObject({
      content: reply,
      places: [],
    });
    expect(complete).toHaveBeenCalledTimes(1);
  });
});
