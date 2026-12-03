import { Injectable, Logger } from '@nestjs/common';
import {
  PLACE_CATEGORIES,
  SearchPlacesQuerySchema,
  isWorkplaceQuery,
  placeTheme,
  type LatLon,
  type Place,
} from '@tuda-suda/contracts';
import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { GeocoderService } from '../geo/geocoder.service';
import type { YandexPlacesRef } from '../geo/yandex-search.service';
import { PlacesService } from '../places/places.service';
import { RagService } from '../rag/rag.service';

export const CHAT_TOOLS = Symbol('CHAT_TOOLS');

export interface ToolResult {
  output: unknown;
  places?: Place[];
  directReply?: string;
  yandexPlacesRef?: YandexPlacesRef;
}

export interface ChatTools {
  listDefinitions(): Promise<ChatCompletionTool[]>;
  execute(
    name: string,
    args: unknown,
    location?: LatLon,
    userMessage?: string,
  ): Promise<ToolResult>;
}

const SearchArgsSchema = SearchPlacesQuerySchema.extend({
  q: z.string().trim().min(2).max(300).optional(),
});

const GeocodeArgsSchema = z.object({
  query: z.string().trim().min(2).max(200),
});

export const GEOCODE_TOOL = {
  type: 'function',
  function: {
    name: 'geocode',
    description: 'Находит координаты города или адреса.',
    parameters: {
      type: 'object',
      properties: { query: { type: 'string' } },
      required: ['query'],
      additionalProperties: false,
    },
  },
} satisfies ChatCompletionTool;

@Injectable()
export class LocalChatTools implements ChatTools {
  private readonly logger = new Logger(LocalChatTools.name);

  private readonly definitions: ChatCompletionTool[] = [
    {
      type: 'function',
      function: {
        name: 'search_places',
        description:
          'Ищет места из базы. Передай описание или назначение места в q. Если пользователь назвал город, передай его в city. Иначе можно искать вокруг координат.',
        parameters: {
          type: 'object',
          properties: {
            q: {
              type: 'string',
              minLength: 2,
              maxLength: 300,
              description:
                'Какое место нужно, например «тихое кафе с розетками для работы с ноутбуком».',
            },
            city: { type: 'string' },
            lat: { type: 'number' },
            lon: { type: 'number' },
            category: { type: 'string', enum: [...PLACE_CATEGORIES] },
            cuisine: {
              type: 'string',
              description: 'Код кухни на английском, например georgian.',
            },
            maxBudget: { type: 'integer', minimum: 1 },
            minRating: { type: 'number', minimum: 0, maximum: 5 },
            accessible: { type: 'boolean' },
            kidsFriendly: { type: 'boolean' },
            limit: { type: 'integer', minimum: 1, maximum: 10 },
          },
          additionalProperties: false,
        },
      },
    },
    GEOCODE_TOOL,
  ];

  constructor(
    private readonly places: PlacesService,
    private readonly geocoder: GeocoderService,
    private readonly rag: RagService,
  ) {}

  listDefinitions(): Promise<ChatCompletionTool[]> {
    return Promise.resolve(this.definitions);
  }

  async execute(
    name: string,
    args: unknown,
    location?: LatLon,
    userMessage?: string,
  ): Promise<ToolResult> {
    if (name === 'search_places') {
      const parsed = SearchArgsSchema.safeParse(args);
      if (!parsed.success) {
        return { output: { error: 'Некорректные фильтры поиска' } };
      }
      const { q, ...query } = parsed.data;
      const hasCoordinates = query.lat !== undefined && query.lon !== undefined;
      const filters = {
        ...query,
        ...(!query.city && !hasCoordinates && location),
        limit: Math.min(query.limit, 10),
      };
      const description =
        q?.toLowerCase() === query.city?.toLowerCase() ? undefined : q;
      const searchText =
        userMessage &&
        (isWorkplaceQuery(userMessage) || placeTheme(userMessage))
          ? userMessage
          : description;
      const places = searchText
        ? await this.rag.search({ ...filters, q: searchText })
        : await this.places.search(filters);
      this.logger.debug(`search_places: найдено ${places.length} мест`);

      return {
        places,
        output: places.map(
          ({
            id,
            name,
            category,
            address,
            city,
            rating,
            ratingSource,
            avgCheck,
            cuisine,
            accessible,
            kidsFriendly,
            description,
          }) => ({
            id,
            name,
            category,
            address,
            city,
            rating,
            ratingSource,
            avgCheck,
            cuisine,
            accessible,
            kidsFriendly,
            description,
          }),
        ),
      };
    }

    if (name === 'geocode') {
      const parsed = GeocodeArgsSchema.safeParse(args);
      if (!parsed.success) {
        return {
          output: { error: 'Для геокодирования нужен город или адрес' },
        };
      }
      return { output: await this.geocoder.geocode(parsed.data.query) };
    }

    return { output: { error: 'Неизвестный инструмент' } };
  }
}
