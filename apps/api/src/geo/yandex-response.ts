import { BadGatewayException } from '@nestjs/common';
import type { ZodType, ZodTypeDef } from 'zod';

export async function fetchYandex<T>(
  url: URL,
  schema: ZodType<T, ZodTypeDef, unknown>,
  timeoutMs: number,
  service: string,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch {
    throw new BadGatewayException(`${service}: нет ответа от Яндекса`);
  }

  if (!response.ok) {
    throw new BadGatewayException(
      `${service}: Яндекс ответил HTTP ${response.status}`,
    );
  }

  const payload: unknown = await response.json().catch(() => null);
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new BadGatewayException(
      `${service}: неожиданный формат ответа Яндекса`,
    );
  }
  return parsed.data;
}
