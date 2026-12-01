import { z } from 'zod';

try {
  process.loadEnvFile('.env');
} catch (error) {
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
    throw error;
  }
}

export const config = z
  .object({
    PORT: z.coerce.number().int().min(1).max(65535).default(4100),
    MCP_HOST: z.enum(['127.0.0.1', '0.0.0.0']).default('127.0.0.1'),
    API_URL: z.string().url().default('http://localhost:4000'),
  })
  .parse(process.env);

type Query = Record<string, string | number | boolean | undefined>;

export class PlacesApiError extends Error {
  constructor(status: number) {
    super(
      status === 404
        ? 'Место не найдено'
        : `API поиска вернул ошибку HTTP ${status}`,
    );
  }
}

export async function apiGet<T>(
  path: string,
  schema: z.ZodType<T>,
  params: Query = {},
): Promise<T> {
  const url = new URL(path, config.API_URL);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const response = await fetch(url, {
    redirect: 'error',
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new PlacesApiError(response.status);
  }
  return schema.parse(await response.json());
}
