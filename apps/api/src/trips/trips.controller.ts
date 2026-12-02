import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AddTripPlaceSchema,
  CreateTripSchema,
  type AddTripPlaceBody,
  type CreateTripBody,
} from '@tuda-suda/contracts';
import { JwtGuard } from '../auth/jwt.guard';
import { UserId } from '../auth/user-id.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { TripsService } from './trips.service';

@Controller('trips')
@UseGuards(JwtGuard)
export class TripsController {
  constructor(private readonly trips: TripsService) {}

  @Get()
  list(@UserId() userId: string) {
    return this.trips.list(userId);
  }

  @Post()
  create(
    @UserId() userId: string,
    @Body(new ZodPipe(CreateTripSchema)) body: CreateTripBody,
  ) {
    return this.trips.create(userId, body);
  }

  @Get(':id')
  get(@UserId() userId: string, @Param('id') id: string) {
    return this.trips.get(userId, id);
  }

  @Delete(':id')
  remove(@UserId() userId: string, @Param('id') id: string) {
    return this.trips.remove(userId, id);
  }

  @Post(':id/places')
  addPlace(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodPipe(AddTripPlaceSchema)) body: AddTripPlaceBody,
  ) {
    return this.trips.addPlace(userId, id, body.placeId);
  }

  @Delete(':id/places/:placeId')
  removePlace(
    @UserId() userId: string,
    @Param('id') id: string,
    @Param('placeId') placeId: string,
  ) {
    return this.trips.removePlace(userId, id, placeId);
  }
}
