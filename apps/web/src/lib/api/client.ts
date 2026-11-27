import { ApiErrorSchema } from '@tuda-suda/contracts';
import type { ZodType, ZodTypeDef } from 'zod';
import { API_URL } from '@/lib/config';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

type QueryValue = string | number | boolean | undefined;

export function toQuery(params: Record<string, QueryValue>): string {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') query.set(key, String(value));
  }
  const result = query.toString();
  return result ? `?${result}` : '';
}

export async function request<T>(
  path: string,
  schema: ZodType<T, ZodTypeDef, unknown>,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body) headers.set('Content-Type', 'application/json');
  if (authToken) headers.set('Authorization', `Bearer ${authToken}`);

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiError(0, 'Сервер недоступен. Запущен ли API?');
  }

  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = ApiErrorSchema.safeParse(data);
    const message = error.success ? error.data.message : `Ошибка ${response.status}`;
    throw new ApiError(response.status, message);
  }

  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error('Ответ не по контракту', path, parsed.error.issues);
    throw new ApiError(500, 'Сервер прислал неожиданные данные');
  }
  return parsed.data;
}
