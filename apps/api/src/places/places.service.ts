import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Place, SearchPlacesQuery } from '@tuda-suda/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { toPlaceDto } from './place.mapper';

const NEAR_DEGREES = 0.15;

@Injectable()
export class PlacesService {
  constructor(private readonly prisma: PrismaService) {}

  async search(query: SearchPlacesQuery): Promise<Place[]> {
    const {
      city,
      lat,
      lon,
      category,
      cuisine,
      maxBudget,
      minRating,
      accessible,
      kidsFriendly,
      limit,
    } = query;
    const where: Prisma.PlaceWhereInput = {};

    if (city) {
      where.city = { equals: city, mode: 'insensitive' };
    } else if (lat !== undefined && lon !== undefined) {
      where.lat = { gte: lat - NEAR_DEGREES, lte: lat + NEAR_DEGREES };
      where.lon = { gte: lon - NEAR_DEGREES, lte: lon + NEAR_DEGREES };
    }

    if (category) where.category = category;
    if (cuisine) where.cuisine = { has: cuisine.toLowerCase() };
    if (maxBudget !== undefined) where.avgCheck = { lte: maxBudget };
    if (minRating !== undefined) where.rating = { gte: minRating };
    if (accessible) where.accessible = true;
    if (kidsFriendly) where.kidsFriendly = true;

    const rows = await this.prisma.place.findMany({
      where,
      orderBy: [{ rating: { sort: 'desc', nulls: 'last' } }, { name: 'asc' }],
      take: limit,
    });

    return rows.map(toPlaceDto);
  }

  async findById(id: string): Promise<Place | null> {
    const row = await this.prisma.place.findUnique({ where: { id } });
    return row ? toPlaceDto(row) : null;
  }

  async findByIds(ids: string[]): Promise<Place[]> {
    if (ids.length === 0) return [];

    const rows = await this.prisma.place.findMany({
      where: { id: { in: ids } },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));

    return ids.flatMap((id) => {
      const row = byId.get(id);
      return row ? [toPlaceDto(row)] : [];
    });
  }
}
