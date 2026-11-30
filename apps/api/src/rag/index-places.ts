import 'reflect-metadata';
import '../config/env';
import { NestFactory } from '@nestjs/core';
import { RagModule } from './rag.module';
import { RagService } from './rag.service';

async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(RagModule, {
    abortOnError: false,
    logger: ['error', 'warn'],
  });

  try {
    const count = await app.get(RagService).indexMissing();
    console.log(`Проиндексировано мест: ${count}`);
  } finally {
    await app.close();
  }
}

void main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
