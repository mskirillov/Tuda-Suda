import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma, type Trip as TripRow } from '@prisma/client';
import {
  isVisitBeforeTripStart,
  VISIT_BEFORE_TRIP_START,
  type CreateTripBody,
  type Trip,
  type TripDetails,
  type UpdateTripPlaceBody,
} from '@tuda-suda/contracts';
import { toPlaceDto } from '../places/place.mapper';
import { PrismaService } from '../prisma/prisma.service';

function toTrip(row: TripRow & { _count: { places: number } }): Trip {
  return {
    id: row.id,
    title: row.title,
    city: row.city,
    startDate: row.startDate?.toISOString().slice(0, 10) ?? null,
    endDate: row.endDate?.toISOString().slice(0, 10) ?? null,
    createdAt: row.createdAt.toISOString(),
    placesCount: row._count.places,
  };
}

const placeCount = { select: { places: true } } as const;

@Injectable()
export class TripsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string): Promise<Trip[]> {
    const trips = await this.prisma.trip.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      include: { _count: placeCount },
    });
    return trips.map(toTrip);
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
    return {
      ...toTrip({ ...trip, _count: { places: trip.places.length } }),
      places: trip.places.map(({ place, note, plannedAt }, order) => ({
        place: toPlaceDto(place),
        note,
        plannedAt: plannedAt?.toISOString() ?? null,
        order,
      })),
    };
  }

  async remove(userId: string, id: string) {
    const { count } = await this.prisma.trip.deleteMany({
      where: { id, userId },
    });
    if (!count) throw new NotFoundException('Поездка не найдена');
    return { ok: true };
  }

  async addPlace(userId: string, id: string, placeId: string) {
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
    const where = { tripId: id, placeId, trip: { userId } };
    const { plannedAt, note } = body;
    const data: Prisma.TripPlaceUpdateManyMutationInput = {};
    if (typeof plannedAt === 'string') {
      const visit = await this.prisma.tripPlace.findFirst({
        where,
        select: { trip: { select: { startDate: true } } },
      });
      if (!visit) throw new NotFoundException('Место в поездке не найдено');
      const startDate =
        visit.trip.startDate?.toISOString().slice(0, 10) ?? null;
      if (isVisitBeforeTripStart(plannedAt, startDate)) {
        throw new BadRequestException(VISIT_BEFORE_TRIP_START);
      }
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
