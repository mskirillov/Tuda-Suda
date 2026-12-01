import { Injectable, Logger } from '@nestjs/common';
import type { OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { env } from '../config/env';
import { RagService } from './rag.service';

const INDEX_INTERVAL_MS = 60_000;

@Injectable()
export class RagIndexWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RagIndexWorker.name);
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = false;

  constructor(private readonly rag: RagService) {}

  onApplicationBootstrap(): void {
    if (!env.RAG_AUTO_INDEX) return;
    if (!env.OPENAI_API_KEY.trim()) {
      this.logger.warn('Автоиндексация мест ожидает OPENAI_API_KEY');
      return;
    }

    void this.index();
  }

  onModuleDestroy(): void {
    this.stopped = true;
    clearTimeout(this.timer);
  }

  private async index(): Promise<void> {
    try {
      const count = await this.rag.indexPlaces();
      if (count > 0) this.logger.log(`Проиндексировано мест: ${count}`);
    } catch (error) {
      const reason =
        error instanceof Error ? error.message : 'неизвестная ошибка';
      this.logger.warn(`Не удалось проиндексировать места: ${reason}`);
    } finally {
      if (!this.stopped) {
        this.timer = setTimeout(() => void this.index(), INDEX_INTERVAL_MS);
        this.timer.unref();
      }
    }
  }
}
