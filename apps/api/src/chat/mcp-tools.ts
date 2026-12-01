import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {
  PlaceSchema,
  isWorkplaceQuery,
  placeTheme,
  type LatLon,
} from '@tuda-suda/contracts';
import type { ChatCompletionTool } from 'openai/resources/chat/completions';
import { z } from 'zod';
import { env } from '../config/env';
import {
  GEOCODE_TOOL,
  LocalChatTools,
  type ChatTools,
  type ToolResult,
} from './chat.tools';

const MCP_TOOLS = new Set([
  'search_places',
  'semantic_search_places',
  'get_place',
]);
const ArgumentsSchema = z.record(z.unknown());
const PlacesResultSchema = z.object({ places: z.array(PlaceSchema) });
const DISCOVERY_TIMEOUT = 5_000;

@Injectable()
export class McpTools implements ChatTools {
  private readonly logger = new Logger(McpTools.name);

  constructor(private readonly localTools: LocalChatTools) {}

  async listDefinitions(): Promise<ChatCompletionTool[]> {
    const { tools } = await this.withClient((client) =>
      client.listTools(undefined, { timeout: DISCOVERY_TIMEOUT }),
    );
    const definitions = tools
      .filter(({ name }) => MCP_TOOLS.has(name))
      .map<ChatCompletionTool>(({ name, description, inputSchema }) => ({
        type: 'function',
        function: { name, description, parameters: inputSchema },
      }));
    return [...definitions, GEOCODE_TOOL];
  }

  async execute(
    name: string,
    args: unknown,
    location?: LatLon,
    userMessage?: string,
  ): Promise<ToolResult> {
    if (name === GEOCODE_TOOL.function.name) {
      return this.localTools.execute(name, args, location);
    }

    if (!MCP_TOOLS.has(name)) {
      return { output: { error: 'Неизвестный инструмент' } };
    }
    const parsed = ArgumentsSchema.safeParse(args);
    if (!parsed.success) {
      return { output: { error: 'Некорректные параметры инструмента' } };
    }

    const query = { ...parsed.data };
    if (name === 'search_places' || name === 'semantic_search_places') {
      const requestText = userMessage?.trim();
      if (
        requestText &&
        requestText.length <= 300 &&
        (isWorkplaceQuery(requestText) || placeTheme(requestText))
      ) {
        name = 'semantic_search_places';
        query.q = requestText;
      } else if (
        name === 'semantic_search_places' &&
        typeof query.q === 'string' &&
        typeof query.city === 'string' &&
        query.q.trim().toLowerCase() === query.city.trim().toLowerCase()
      ) {
        name = 'search_places';
        delete query.q;
      }
    }
    const hasCoordinates =
      typeof query.lat === 'number' && typeof query.lon === 'number';
    const argumentsWithLocation =
      (name === 'search_places' || name === 'semantic_search_places') &&
      !query.city &&
      !hasCoordinates &&
      location
        ? { ...query, lat: location.lat, lon: location.lon }
        : query;

    const result = await this.withClient((client) =>
      client.callTool({ name, arguments: argumentsWithLocation }, undefined, {
        timeout: 25_000,
      }),
    );
    if (result.isError) {
      return { output: { error: 'Не удалось выполнить поиск мест через MCP' } };
    }

    const places = PlacesResultSchema.safeParse(result.structuredContent);
    if (!places.success) {
      return { output: { error: 'MCP вернул некорректные данные о местах' } };
    }

    this.logger.debug(`${name}: найдено ${places.data.places.length} мест`);
    return { output: places.data.places, places: places.data.places };
  }

  private async withClient<T>(
    operation: (client: Client) => Promise<T>,
  ): Promise<T> {
    const client = new Client({ name: 'tuda-suda-chat', version: '0.1.0' });
    const transport = new StreamableHTTPClientTransport(new URL(env.MCP_URL));
    try {
      await client.connect(transport, { timeout: DISCOVERY_TIMEOUT });
      return await operation(client);
    } catch {
      throw new ServiceUnavailableException(
        'MCP-сервер поиска мест недоступен',
      );
    } finally {
      await client.close().catch(() => undefined);
    }
  }
}
