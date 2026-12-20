import type { PrismaClient } from '@prisma/client';
import type { NearbyDealsDto, ValuationResult } from '@proptech/shared';
import {
  computeValuation,
  findNearbyDeals,
  LOOKBACK_MONTHS,
  type DealSample,
  type ValuationSubject,
} from './valuation.engine';

async function loadDeals(db: PrismaClient, cityId: number, now: Date): Promise<DealSample[]> {
  const since = new Date(now);
  since.setMonth(since.getMonth() - LOOKBACK_MONTHS);
  const rows = await db.governmentDeal.findMany({
    where: { cityId, dealDate: { gte: since } },
    select: {
      street: true,
      rooms: true,
      sqft: true,
      dealPrice: true,
      dealDate: true,
      lat: true,
      lng: true,
      buildYear: true,
    },
  });
  return rows;
}

export async function valuateForCity(
  db: PrismaClient,
  cityId: number,
  subject: ValuationSubject,
  now = new Date(),
): Promise<ValuationResult | null> {
  return computeValuation(subject, await loadDeals(db, cityId, now), now);
}

/** Most recent deals around a property (same street, else within 500 m, else the city). */
export async function nearbyDealsForCity(
  db: PrismaClient,
  cityId: number,
  subject: Pick<ValuationSubject, 'rooms' | 'streetName' | 'lat' | 'lng'>,
  limit = 10,
  now = new Date(),
): Promise<NearbyDealsDto> {
  const found = findNearbyDeals(subject, await loadDeals(db, cityId, now), limit, now);
  return found ?? { scope: null, deals: [] };
}
