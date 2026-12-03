import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { GeoController } from './geo.controller';
import { GeocoderService } from './geocoder.service';
import { YandexSearchService } from './yandex-search.service';
import { YandexRatingWorker } from './yandex-rating.worker';
import { YandexSearchCache } from './yandex-search-cache.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [GeoController],
  providers: [
    GeocoderService,
    YandexSearchService,
    YandexRatingWorker,
    YandexSearchCache,
  ],
  exports: [GeocoderService, YandexSearchService, YandexSearchCache],
})
export class GeoModule {}
