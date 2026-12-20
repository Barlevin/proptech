import type { PrismaClient } from '@prisma/client';
import { normalizeStreet } from '../../lib/streets';
import type { DealsProvider, RawDeal } from '../../providers/deals/types';
import { LOOKBACK_MONTHS } from '../valuation/valuation.engine';

export interface ImportOptions {
  /** Look-back window; defaults to what the valuation engine uses (older deals would be ignored anyway). */
  months?: number;
  /** Remove the city's seeded demo deals once real deals were stored (default true). */
  replaceSeed?: boolean;
  /** Fetch and validate but do not write. */
  dryRun?: boolean;
  now?: Date;
}

export interface ImportSummary {
  city: string;
  source: string;
  fetched: number;
  inserted: number;
  duplicates: number;
  seedRemoved: number;
  dryRun: boolean;
}

const BATCH_SIZE = 1000;

/** Fetches deals for one city from a provider and stores them idempotently. */
export async function importDeals(
  db: PrismaClient,
  provider: DealsProvider,
  citySlug: string,
  options: ImportOptions = {},
): Promise<ImportSummary> {
  const { months = LOOKBACK_MONTHS, replaceSeed = true, dryRun = false, now = new Date() } = options;
  const city = await db.city.findUnique({ where: { slug: citySlug }, include: { streets: true } });
  if (!city) throw new Error(`Unknown city "${citySlug}"`);
  if (provider.source === 'nadlan' && city.govCode == null) {
    throw new Error(`City "${citySlug}" has no gov_code, so it cannot be queried on nadlan.gov.il`);
  }

  const since = new Date(now);
  since.setMonth(since.getMonth() - months);

  const raw: RawDeal[] = await provider.fetchDeals({
    govCode: city.govCode ?? 0,
    cityNameHe: city.nameHe,
    since,
  });

  // Use our canonical street spelling when a known street matches, so the engine can find same-street deals.
  const canonical = new Map(city.streets.map((s) => [normalizeStreet(s.nameHe), s.nameHe]));
  const unique = new Map<string, RawDeal>();
  for (const deal of raw) unique.set(deal.externalId, deal);
  const deals = [...unique.values()];

  const summary: ImportSummary = {
    city: citySlug,
    source: provider.source,
    fetched: deals.length,
    inserted: 0,
    duplicates: 0,
    seedRemoved: 0,
    dryRun,
  };
  if (dryRun || deals.length === 0) return summary;

  for (let i = 0; i < deals.length; i += BATCH_SIZE) {
    const batch = deals.slice(i, i + BATCH_SIZE);
    const result = await db.governmentDeal.createMany({
      skipDuplicates: true,
      data: batch.map((d) => ({
        cityId: city.id,
        city: city.nameHe,
        street: canonical.get(normalizeStreet(d.street)) ?? d.street,
        rooms: d.rooms,
        sqft: d.sqm,
        dealPrice: d.price,
        dealDate: d.dealDate,
        blockParcel: d.blockParcel,
        buildYear: d.buildYear ?? null,
        floor: d.floor ?? null,
        lat: d.lat ?? null,
        lng: d.lng ?? null,
        source: provider.source,
        externalId: d.externalId,
      })),
    });
    summary.inserted += result.count;
  }
  summary.duplicates = deals.length - summary.inserted;

  if (replaceSeed) {
    const removed = await db.governmentDeal.deleteMany({ where: { cityId: city.id, source: 'seed' } });
    summary.seedRemoved = removed.count;
  }
  return summary;
}
