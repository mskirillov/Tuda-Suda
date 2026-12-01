import { createMcpExpressApp } from '@modelcontextprotocol/sdk/server/express.js';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { PlaceSchema, type Place } from '@tuda-suda/contracts';
import { z } from 'zod';
import { apiGet, config, PlacesApiError } from './api';

const PlaceListSchema = z.array(PlaceSchema);
const city = z.string().trim().min(1).optional().describe('Город по-русски.');

async function findPlaces(
  load: () => Promise<Place[]>,
): Promise<CallToolResult> {
  try {
    const places = await load();
    return {
      content: [{ type: 'text', text: JSON.stringify(places) }],
      structuredContent: { places },
    };
  } catch (error) {
    const message =
      error instanceof PlacesApiError
        ? error.message
        : 'Не удалось получить места от API';
    return { isError: true, content: [{ type: 'text', text: message }] };
  }
}

function buildServer(): McpServer {
  const server = new McpServer({ name: 'tuda-suda-places', version: '0.1.0' });

  server.registerTool(
    'search_places',
    {
      title: 'Поиск мест по фильтрам',
      description:
        'Ищет места по городу или координатам. При необходимости передай категорию, кухню, бюджет или рейтинг.',
      inputSchema: {
        city,
        lat: z.number().min(-90).max(90).optional(),
        lon: z.number().min(-180).max(180).optional(),
        category: PlaceSchema.shape.category.optional(),
        cuisine: z
          .string()
          .trim()
          .min(1)
          .optional()
          .describe('Код кухни на английском, например georgian.'),
        maxBudget: z.number().int().positive().optional(),
        minRating: z.number().min(0).max(5).optional(),
        accessible: z.boolean().optional(),
        kidsFriendly: z.boolean().optional(),
        limit: z.number().int().min(1).max(10).optional(),
      },
    },
    (args) => findPlaces(() => apiGet('/places/search', PlaceListSchema, args)),
  );

  server.registerTool(
    'semantic_search_places',
    {
      title: 'Поиск мест по смыслу',
      description:
        'Ищет места по описанию, например «тихое кафе с видом на город». Если известен город, передай его в city.',
      inputSchema: {
        q: z.string().trim().min(2).max(300),
        city,
        limit: z.number().int().min(1).max(10).optional(),
      },
    },
    (args) => findPlaces(() => apiGet('/rag/search', PlaceListSchema, args)),
  );

  server.registerTool(
    'get_place',
    {
      title: 'Детали места',
      description: 'Возвращает подробности места по идентификатору из поиска.',
      inputSchema: {
        id: z
          .string()
          .trim()
          .min(1)
          .max(100)
          .regex(/^[\w-]+$/),
      },
    },
    ({ id }) =>
      findPlaces(async () => [
        await apiGet(`/places/${encodeURIComponent(id)}`, PlaceSchema),
      ]),
  );

  return server;
}

const app = createMcpExpressApp({
  host: config.MCP_HOST,
  allowedHosts:
    config.MCP_HOST === '0.0.0.0'
      ? ['mcp', 'localhost', '127.0.0.1']
      : ['localhost', '127.0.0.1'],
});

app.post('/mcp', async (request, response) => {
  const server = buildServer();
  const transport = new StreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  response.once('close', () => {
    void server.close().catch((error: unknown) => console.error(error));
  });

  await server.connect(transport);
  await transport.handleRequest(request, response, request.body);
});

app.all('/mcp', (_request, response) => {
  response
    .set('Allow', 'POST')
    .status(405)
    .json({
      jsonrpc: '2.0',
      error: { code: -32000, message: 'Method not allowed' },
      id: null,
    });
});

app.listen(config.PORT, config.MCP_HOST, () => {
  console.log(`MCP: http://${config.MCP_HOST}:${config.PORT}/mcp`);
});
