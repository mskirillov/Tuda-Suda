import { Injectable, Logger } from '@nestjs/common';
import {
  PLACE_CATEGORIES,
  SearchPlacesQuerySchema,
  type LatLon,
  type Place,
} from '@tuda-suda/contracts';
import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { GeocoderService } from '../geo/geocoder.service';
import { PlacesService } from '../places/places.service';

export const CHAT_TOOLS = Symbol('CHAT_TOOLS');

export interface ToolResult {
  output: unknown;
  places?: Place[];
}

export interface ChatTools {
  listDefinitions(): Promise<ChatCompletionTool[]>;
  execute(name: string, args: unknown, location?: LatLon): Promise<ToolResult>;
}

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
          'Ищет места из базы. Если пользователь назвал город, передай его в city. Иначе можно искать вокруг координат.',
        parameters: {
          type: 'object',
          properties: {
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
  ) {}

  listDefinitions(): Promise<ChatCompletionTool[]> {
    return Promise.resolve(this.definitions);
  }

  async execute(
    name: string,
    args: unknown,
    location?: LatLon,
  ): Promise<ToolResult> {
    if (name === 'search_places') {
      const parsed = SearchPlacesQuerySchema.safeParse(args);
      if (!parsed.success) {
        return { output: { error: 'Некорректные фильтры поиска' } };
      }
      const query = parsed.data;
      const hasCoordinates = query.lat !== undefined && query.lon !== undefined;
      const places = await this.places.search({
        ...query,
        ...(!query.city && !hasCoordinates && location),
        limit: Math.min(query.limit, 10),
      });
      this.logger.debug(`search_places: найдено ${places.length} мест`);

      return {
        places,
        output: places.map(
          ({ id, name, category, address, city, rating, avgCheck }) => ({
            id,
            name,
            category,
            address,
            city,
            rating,
            avgCheck,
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
