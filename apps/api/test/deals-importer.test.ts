import type { PrismaClient } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { importDeals } from '../src/modules/deals/deals.importer';
import type { DealsProvider, RawDeal } from '../src/providers/deals/types';

const NOW = new Date('2026-06-01T00:00:00Z');

function deal(id: string, street = 'שדרות רוטשילד'): RawDeal {
  return {
    externalId: id,
    street,
    rooms: 3,
    sqm: 75,
    price: 3_000_000,
    dealDate: new Date('2026-05-01'),
    blockParcel: '6905/1',
    lat: 32.06,
    lng: 34.77,
  };
}

/** In-memory stand-in for the parts of Prisma the importer uses. */
function fakeDb(opts: { govCode: number | null } = { govCode: 5000 }) {
  const rows: { source: string; externalId: string | null; street: string; cityId: number }[] = [
    { source: 'seed', externalId: null, street: 'דיזנגוף', cityId: 1 },
    { source: 'seed', externalId: null, street: 'דיזנגוף', cityId: 1 },
    { source: 'seed', externalId: null, street: 'ביאליק', cityId: 2 },
  ];
  const db = {
    city: {
      findUnique: async ({ where }: { where: { slug: string } }) =>
        where.slug === 'tel-aviv'
          ? { id: 1, nameHe: 'תל אביב-יפו', govCode: opts.govCode, streets: [{ nameHe: 'רוטשילד' }, { nameHe: 'דיזנגוף' }] }
          : null,
    },
    governmentDeal: {
      createMany: async ({ data }: { data: { source: string; externalId: string; street: string; cityId: number }[] }) => {
        let count = 0;
        for (const d of data) {
          if (rows.some((r) => r.source === d.source && r.externalId === d.externalId)) continue;
          rows.push(d);
          count++;
        }
        return { count };
      },
      deleteMany: async ({ where }: { where: { cityId: number; source: string } }) => {
        const before = rows.length;
        for (let i = rows.length - 1; i >= 0; i--) {
          if (rows[i].cityId === where.cityId && rows[i].source === where.source) rows.splice(i, 1);
        }
        return { count: before - rows.length };
      },
    },
  };
  return { db: db as unknown as PrismaClient, rows };
}

const provider = (deals: RawDeal[], source: DealsProvider['source'] = 'file'): DealsProvider => ({
  source,
  fetchDeals: async () => deals,
});

describe('importDeals', () => {
  it('stores deals, uses canonical street names and replaces the seeded demo deals of that city only', async () => {
    const { db, rows } = fakeDb();
    const summary = await importDeals(db, provider([deal('a'), deal('b')]), 'tel-aviv', { now: NOW });
    expect(summary).toMatchObject({ fetched: 2, inserted: 2, duplicates: 0, seedRemoved: 2 });
    expect(rows.filter((r) => r.source === 'file').every((r) => r.street === 'רוטשילד')).toBe(true);
    expect(rows.filter((r) => r.source === 'seed')).toHaveLength(1); // other city untouched
  });

  it('is idempotent', async () => {
    const { db, rows } = fakeDb();
    await importDeals(db, provider([deal('a')]), 'tel-aviv', { now: NOW });
    const again = await importDeals(db, provider([deal('a'), deal('a'), deal('b')]), 'tel-aviv', { now: NOW });
    expect(again).toMatchObject({ fetched: 2, inserted: 1, duplicates: 1 });
    expect(rows.filter((r) => r.source === 'file')).toHaveLength(2);
  });

  it('keeps seeded deals when asked, on a dry run, or when nothing was fetched', async () => {
    for (const run of [
      { opts: { replaceSeed: false }, deals: [deal('a')] },
      { opts: { dryRun: true }, deals: [deal('a')] },
      { opts: {}, deals: [] as RawDeal[] },
    ]) {
      const { db, rows } = fakeDb();
      await importDeals(db, provider(run.deals), 'tel-aviv', { now: NOW, ...run.opts });
      expect(rows.filter((r) => r.source === 'seed' && r.cityId === 1)).toHaveLength(2);
    }
  });

  it('rejects unknown cities and nadlan imports for cities without a gov code', async () => {
    await expect(importDeals(fakeDb().db, provider([]), 'nowhere')).rejects.toThrow(/Unknown city/);
    await expect(importDeals(fakeDb({ govCode: null }).db, provider([], 'nadlan'), 'tel-aviv')).rejects.toThrow(/gov_code/);
  });
});
