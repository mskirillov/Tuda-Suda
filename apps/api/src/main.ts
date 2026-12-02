import 'reflect-metadata';
import { env } from './config/env';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { AppModule } from './app.module';
import { HttpErrorFilter } from './common/http-error.filter';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // In production Caddy is the only public entry point and forwards the client IP.
  if (env.TRUST_PROXY) app.set('trust proxy', 1);
  app.enableCors({
    origin: env.WEB_ORIGIN.split(',').map((origin) => origin.trim()),
  });
  app.enableShutdownHooks();
  app.useGlobalFilters(new HttpErrorFilter());
  await app.listen(env.PORT, '0.0.0.0');
  console.log(`API: http://localhost:${env.PORT}`);
}

void bootstrap();
