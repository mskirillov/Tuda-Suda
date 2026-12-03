import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Trip as TripRow } from '@prisma/client';
import {
  isVisitBeforeTripStart,
  VISIT_BEFORE_TRIP_START,
  type AddTripPlaceBody,
  type CreateTripBody,
  type Trip,
  type TripDates,
  type TripDetails,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { YandexSearchCache } from '../geo/yandex-search-cache.service';
import { toPlaceDto } from '../places/place.mapper';
import { PrismaService } from '../prisma/prisma.service';

function toTripDates(row: Pick<TripRow, 'startDate' | 'endDate'>): TripDates {
  return {
    startDate: row.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: row.endDate?.toISOString().slice(0, 10) ?? null,
  };
}

function toTrip(row: TripRow & { _count: { places: number } }): Trip {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    ...toTripDates(row),
    createdAt: row.createdAt.toISOString(),
    placesCount: row._count.places,
  };
}

const placeCount = { select: { places: true } } as const;

@Injectable()
export class TripsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly yandex: YandexSearchCache,
  ) {}

  async list(userId: string): Promise<Trip[]> {
    const trips = await this.prisma.trip.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { _count: placeCount },
    });
    return Promise.all(
      trips.map(async (trip) => {
        const placesCount =
          trip._count.places +
          (await this.yandex.listTripPlaces(trip.id)).length;
        return { ...toTrip(trip), placesCount };
      }),
    );
  }

  async create(userId: string, body: CreateTripBody): Promise<Trip> {
    const trip = await this.prisma.trip.create({
      data: {
        userId,
        title: body.title,
        city: body.city || null,
        startDate: body.startDate ? new Date(body.startDate) : null,
        endDate: body.endDate ? new Date(body.endDate) : null,
      },
      include: { _count: placeCount },
    });
    return toTrip(trip);
  }

  async get(userId: string, id: string): Promise<TripDetails> {
    const trip = await this.prisma.trip.findUnique({
      where: { id, userId },
      include: {
        places: { orderBy: { order: 'asc' }, include: { place: true } },
      },
    });
    if (!trip) throw new NotFoundException('Поездка не найдена');
    const temporary = await this.yandex.listTripPlaces(id);
    return {
      ...toTrip({
        ...trip,
        _count: { places: trip.places.length + temporary.length },
      }),
      places: [
        ...trip.places.map(({ place, note, plannedAt }, order) => ({
          place: toPlaceDto(place),
          note,
          plannedAt: plannedAt?.toISOString() ?? null,
          order,
        })),
        ...temporary,
      ],
    };
  }

  async updateDates(
    userId: string,
    id: string,
    dates: TripDates,
  ): Promise<TripDates> {
    try {
      const row = await this.prisma.trip.update({
        where: { id, userId },
        data: {
          startDate: dates.startDate ? new Date(dates.startDate) : null,
          endDate: dates.endDate ? new Date(dates.endDate) : null,
        },
        select: { startDate: true, endDate: true },
      });
      return toTripDates(row);
    } catch (error) {
      this.rethrowMissingTrip(error);
    }
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.trip.deleteMany({
      where: { id, userId },
    });
    if (!count) throw new NotFoundException('Поездка не найдена');
    await this.yandex.clearTripPlaces(id);
    return { ok: true };
  }

  async addPlace(
    userId: string,
    id: string,
    { placeId, yandexCacheRef }: AddTripPlaceBody,
  ) {
    if (placeId.startsWith('yandex-live-')) {
      await this.findOwnedTrip(userId, id);
      if (!yandexCacheRef)
        throw new NotFoundException(
          'Карточка устарела. Повторите поиск в чате.',
        );
      await this.yandex.addTripPlace(id, placeId, yandexCacheRef);
      return { ok: true };
    }
    try {
      await this.prisma.trip.update({
        where: { id, userId },
        data: {
          places: { createMany: { data: { placeId }, skipDuplicates: true } },
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new NotFoundException('Место не найдено');
      }
      this.rethrowMissingTrip(error);
    }
    return { ok: true };
  }

  async removePlace(userId: string, id: string, placeId: string) {
    if (placeId.startsWith('yandex-live-')) {
      await this.findOwnedTrip(userId, id);
      await this.yandex.removeTripPlace(id, placeId);
      return { ok: true };
    }
    try {
      await this.prisma.trip.update({
        where: { id, userId },
        data: { places: { deleteMany: { placeId } } },
      });
    } catch (error) {
      this.rethrowMissingTrip(error);
    }
    return { ok: true };
  }

  async updatePlace(
    userId: string,
    id: string,
    placeId: string,
    body: UpdateTripPlaceBody,
  ) {
    if (placeId.startsWith('yandex-live-')) {
      const trip = await this.findOwnedTrip(userId, id);
      this.validateVisitDate(body.plannedAt, trip.startDate);
      const updated = await this.yandex.updateTripPlace(id, placeId, {
        ...body,
        ...(typeof body.plannedAt === 'string' && {
          plannedAt: new Date(body.plannedAt).toISOString(),
        }),
      });
      if (!updated) throw new NotFoundException('Место в поездке не найдено');
      return { ok: true };
    }
    const where = { tripId: id, placeId, trip: { userId } };
    const { plannedAt, note } = body;
    const data: Prisma.TripPlaceUpdateManyMutationInput = {};
    if (typeof plannedAt === 'string') {
      const visit = await this.prisma.tripPlace.findFirst({
        where,
        select: { trip: { select: { startDate: true } } },
      });
      if (!visit) throw new NotFoundException('Место в поездке не найдено');
      this.validateVisitDate(plannedAt, visit.trip.startDate);
    }
    if (plannedAt !== undefined) {
      data.plannedAt = plannedAt === null ? null : new Date(plannedAt);
    }
    if (note !== undefined) data.note = note;

    const { count } = await this.prisma.tripPlace.updateMany({
      where,
      data,
    });
    if (!count) throw new NotFoundException('Место в поездке не найдено');
    return { ok: true };
  }

  private async findOwnedTrip(userId: string, id: string) {
    const trip = await this.prisma.trip.findUnique({
      where: { id, userId },
      select: { startDate: true },
    });
    if (!trip) throw new NotFoundException('Поездка не найдена');
    return trip;
  }

  private validateVisitDate(
    plannedAt: string | null | undefined,
    startDate: Date | null,
  ) {
    if (
      typeof plannedAt === 'string' &&
      isVisitBeforeTripStart(
        plannedAt,
        startDate?.toISOString().slice(0, 10) ?? null,
      )
    ) {
      throw new BadRequestException(VISIT_BEFORE_TRIP_START);
    }
  }

  private rethrowMissingTrip(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2025'
    ) {
      throw new NotFoundException('Поездка не найдена');
    }
    throw error;
  }
}
