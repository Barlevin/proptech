import type { PrismaClient } from '@prisma/client';
import type { ValuationResult } from '@proptech/shared';
import { computeValuation, type ValuationSubject } from './valuation.engine';

export async function valuateForCity(
  db: PrismaClient,
  cityId: number,
  subject: ValuationSubject,
  now = new Date(),
): Promise<ValuationResult | null> {
  const since = new Date(now);
  since.setMonth(since.getMonth() - 36);
  const deals = await db.governmentDeal.findMany({
    where: { cityId, dealDate: { gte: since } },
    select: { street: true, rooms: true, sqft: true, dealPrice: true, dealDate: true },
  });
  return computeValuation(subject, deals, now);
}
