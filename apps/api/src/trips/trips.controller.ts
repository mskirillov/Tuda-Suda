import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  AddTripPlaceSchema,
  CreateTripSchema,
  TripDatesSchema,
  UpdateTripPlaceSchema,
  type AddTripPlaceBody,
  type CreateTripBody,
  type TripDates,
  type TripIcs,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { JwtGuard } from '../auth/jwt.guard';
import { UserId } from '../auth/user-id.decorator';
import { ZodPipe } from '../common/zod.pipe';
import { buildIcs } from './ics';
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

  @Patch(':id/dates')
  updateDates(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodPipe(TripDatesSchema)) dates: TripDates,
  ) {
    return this.trips.updateDates(userId, id, dates);
  }

  @Delete(':id')
  remove(@UserId() userId: string, @Param('id') id: string) {
    return this.trips.remove(userId, id);
  }

  @Get(':id/ics')
  async exportIcs(
    @UserId() userId: string,
    @Param('id') id: string,
  ): Promise<TripIcs> {
    const trip = await this.trips.get(userId, id);
    const places = trip.places.filter(
      ({ place }) => place.yandexSearchExpiresAt === undefined,
    );
    return {
      filename: `tuda-suda-${trip.id}.ics`,
      content: buildIcs({ ...trip, places }),
    };
  }

  @Post(':id/places')
  addPlace(
    @UserId() userId: string,
    @Param('id') id: string,
    @Body(new ZodPipe(AddTripPlaceSchema)) body: AddTripPlaceBody,
  ) {
    return this.trips.addPlace(userId, id, body);
  }

  @Patch(':id/places/:placeId')
  updatePlace(
    @UserId() userId: string,
    @Param('id') id: string,
    @Param('placeId') placeId: string,
    @Body(new ZodPipe(UpdateTripPlaceSchema)) body: UpdateTripPlaceBody,
  ) {
    return this.trips.updatePlace(userId, id, placeId, body);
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
