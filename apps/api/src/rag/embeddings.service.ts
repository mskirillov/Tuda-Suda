import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import OpenAI from 'openai';
import { env } from '../config/env';

const EMBEDDING_DIMENSIONS = 1536;

export function toVector(embedding: number[]): string {
  return `[${embedding.join(',')}]`;
}

@Injectable()
export class EmbeddingsService {
  private readonly client = env.OPENAI_API_KEY.trim()
    ? new OpenAI({
        apiKey: env.OPENAI_API_KEY.trim(),
        baseURL: env.OPENAI_BASE_URL,
        timeout: 30_000,
        maxRetries: 1,
      })
    : undefined;

  async embed(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) return [];

    if (!this.client) {
      throw new ServiceUnavailableException(
        'Эмбеддинги не настроены: нет OPENAI_API_KEY',
      );
    }

    const result = await this.client.embeddings
      .create({
        model: env.EMBEDDING_MODEL,
        input: texts,
        encoding_format: 'float',
      })
      .catch(() => {
        throw new BadGatewayException('Не удалось получить эмбеддинги');
      });

    const embeddings = Array.isArray(result?.data)
      ? [...result.data].sort((a, b) => (a?.index ?? -1) - (b?.index ?? -1))
      : [];
    if (
      embeddings.length !== texts.length ||
      embeddings.some(
        (item, position) =>
          item?.index !== position ||
          !Array.isArray(item.embedding) ||
          item.embedding.length !== EMBEDDING_DIMENSIONS ||
          item.embedding.some((value) => !Number.isFinite(value)),
      )
    ) {
      throw new BadGatewayException(
        'Провайдер вернул эмбеддинги неверного формата',
      );
    }

    return embeddings.map(({ embedding }) => embedding);
  }
}
