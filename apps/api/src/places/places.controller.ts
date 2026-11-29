import {
  Controller,
  Get,
  NotFoundException,
  Param,
  Query,
} from '@nestjs/common';
import {
  SearchPlacesQuerySchema,
  type SearchPlacesQuery,
} from '@tuda-suda/contracts';
import { ZodPipe } from '../common/zod.pipe';
import { PlacesService } from './places.service';

@Controller('places')
export class PlacesController {
  constructor(private readonly places: PlacesService) {}

  @Get('search')
  search(
    @Query(new ZodPipe(SearchPlacesQuerySchema)) query: SearchPlacesQuery,
  ) {
    return this.places.search(query);
  }

  @Get(':id')
  async byId(@Param('id') id: string) {
    const place = await this.places.findById(id);
    if (!place) throw new NotFoundException('Место не найдено');
    return place;
  }
}
