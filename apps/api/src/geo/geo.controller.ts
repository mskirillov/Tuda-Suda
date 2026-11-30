import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import {
  ImportPlacesSchema,
  type ImportPlacesBody,
} from '@tuda-suda/contracts';
import { z } from 'zod';
import { JwtGuard } from '../auth/jwt.guard';
import { ZodPipe } from '../common/zod.pipe';
import { GeocoderService } from './geocoder.service';
import { YandexSearchService } from './yandex-search.service';

const GeocodeQuery = z.object({ q: z.string().trim().min(2).max(200) });

@Controller('geo')
export class GeoController {
  constructor(
    private readonly geocoder: GeocoderService,
    private readonly search: YandexSearchService,
  ) {}

  @Get('geocode')
  geocode(
    @Query(new ZodPipe(GeocodeQuery)) { q }: z.infer<typeof GeocodeQuery>,
  ) {
    return this.geocoder.geocode(q);
  }

  @Post('import')
  @UseGuards(JwtGuard)
  importPlaces(@Body(new ZodPipe(ImportPlacesSchema)) body: ImportPlacesBody) {
    return this.search.importPlaces(body);
  }
}
