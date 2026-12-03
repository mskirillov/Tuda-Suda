import { z } from 'zod';

try {
  process.loadEnvFile('.env');
} catch (error) {
  // В Docker переменные могут передаваться напрямую, без файла.
  if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT')) {
    throw error;
  }
}

const EnvSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().url(),
  WEB_ORIGIN: z.string().default('http://localhost:3000'),
  TRUST_PROXY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  JWT_SECRET: z.string().min(16, 'JWT_SECRET слишком короткий'),
  OPENAI_API_KEY: z.string().default(''),
  OPENAI_BASE_URL: z.string().url().optional(),
  LLM_MODEL: z.string().default('gpt-4o-mini'),
  EMBEDDING_MODEL: z.string().default('text-embedding-3-small'),
  RAG_AUTO_INDEX: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
  YANDEX_GEOCODER_KEY: z.string().default(''),
  YANDEX_SEARCH_KEY: z.string().default(''),
  YANDEX_CACHE_REDIS_URL: z
    .string()
    .trim()
    .pipe(
      z.union([
        z.literal(''),
        z
          .string()
          .url()
          .regex(/^rediss?:\/\//),
      ]),
    )
    .default('redis://127.0.0.1:6380'),
  YANDEX_CACHE_TTL_SECONDS: z.coerce
    .number()
    .int()
    .min(1)
    .max(30 * 24 * 60 * 60)
    .default(7 * 24 * 60 * 60),
  APIFY_TOKEN: z.string().trim().default(''),
  MCP_URL: z.string().url().default('http://localhost:4100/mcp'),
});

export const env = EnvSchema.parse(process.env);
