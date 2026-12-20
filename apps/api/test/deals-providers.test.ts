import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { FileDealsProvider, parseCsv, parseDealDate, parseDealsContent } from '../src/providers/deals/file';
import { mapNadlanItem, NadlanBlockedError, NadlanDealsProvider, streetFromAddress } from '../src/providers/deals/nadlan';

const CSV = [
  'city,street,rooms,area,price,date,gush_chelka,year_built,floor,lat,lng',
  'תל אביב-יפו,דיזנגוף,3,70,"3,500,000",31/05/2026,6905/12,1965,2,32.08,34.77',
  'תל אביב-יפו,דיזנגוף,4,95,4800000,2026-04-01,6905/14,,,,',
  'רמת גן,ביאליק,4,100,3900000,2026-03-01,6100/1,,,,',
  'תל אביב-יפו,,3,70,3500000,2026-03-01,6905/12,,,,',
  'תל אביב-יפו,שינקין,3,70,12,2026-03-01,6905/13,,,,',
].join('\n');

describe('parseCsv', () => {
  it('handles quotes, escaped quotes, CRLF, BOM and semicolons', () => {
    expect(parseCsv('\uFEFFa;b\r\n"x;1";"he said ""hi"""\r\n')).toEqual([
      ['a', 'b'],
      ['x;1', 'he said "hi"'],
    ]);
  });
});

describe('parseDealDate', () => {
  it('accepts ISO and day-first dates', () => {
    expect(parseDealDate('2026-04-01')?.toISOString().slice(0, 10)).toBe('2026-04-01');
    expect(parseDealDate('31/05/2026')?.toISOString().slice(0, 10)).toBe('2026-05-31');
    expect(parseDealDate('31.05.2026')?.toISOString().slice(0, 10)).toBe('2026-05-31');
    expect(parseDealDate('nonsense')).toBeNull();
  });
});

describe('parseDealsContent', () => {
  it('maps columns, validates rows and reports skipped ones', () => {
    const { deals, skipped } = parseDealsContent(CSV, 'csv');
    expect(deals).toHaveLength(3);
    expect(deals[0]).toMatchObject({
      street: 'דיזנגוף',
      rooms: 3,
      sqm: 70,
      price: 3_500_000,
      blockParcel: '6905/12',
      buildYear: 1965,
      floor: 2,
      lat: 32.08,
      lng: 34.77,
    });
    expect(deals[1]).toMatchObject({ buildYear: null, floor: null, lat: null, lng: null });
    expect(skipped.map((s) => s.row)).toEqual([4, 5]);
  });

  it('creates stable ids for rows without one, so re-importing is idempotent', () => {
    const a = parseDealsContent(CSV, 'csv').deals.map((d) => d.externalId);
    const b = parseDealsContent(CSV, 'csv').deals.map((d) => d.externalId);
    expect(a).toEqual(b);
    expect(new Set(a).size).toBe(a.length);
  });

  it('reads JSON arrays and { deals } objects and honours explicit ids', () => {
    const row = { id: 'abc', street: 'Herzl', rooms: 3, sqm: 80, price: 3_000_000, date: '2026-01-02' };
    expect(parseDealsContent(JSON.stringify([row]), 'json').deals[0].externalId).toBe('abc');
    expect(parseDealsContent(JSON.stringify({ deals: [row] }), 'json').deals).toHaveLength(1);
    expect(() => parseDealsContent('{}', 'json')).toThrow();
  });
});

describe('FileDealsProvider', () => {
  const dir = path.join(os.tmpdir(), `deals-${process.pid}`);
  const file = path.join(dir, 'deals.csv');
  afterAll(() => fs.rm(dir, { recursive: true, force: true }));

  it('returns only the requested city and recent deals', async () => {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(file, CSV, 'utf8');
    const provider = new FileDealsProvider(file);
    const deals = await provider.fetchDeals({ govCode: 5000, cityNameHe: 'תל אביב-יפו', since: new Date('2026-03-15') });
    expect(deals.map((d) => d.price)).toEqual([3_500_000, 4_800_000]);
    expect(provider.lastReport.skipped).toHaveLength(2);
  });
});

describe('nadlan provider', () => {
  it('extracts the street from an address', () => {
    expect(streetFromAddress('דיזנגוף 180, תל אביב-יפו')).toBe('דיזנגוף');
    expect(streetFromAddress('בן יהודה 12א')).toBe('בן יהודה');
  });

  it('maps an item, tolerating alternative field names', () => {
    const deal = mapNadlanItem({
      address: 'דיזנגוף 180, תל אביב-יפו',
      dealAmount: 4_100_000,
      dealDate: '2026-02-10T00:00:00',
      assetRoomNum: 3.5,
      assetArea: 82,
      floorNo: 'קרקע',
      yearBuilt: 1990,
      keyvalue: 'k-1',
    })!;
    expect(deal).toMatchObject({ externalId: 'k-1', street: 'דיזנגוף', price: 4_100_000, rooms: 3.5, sqm: 82, floor: 0, buildYear: 1990 });
    expect(mapNadlanItem({ address: 'x 1', dealAmount: 0 })).toBeNull();
  });

  it('pages newest-first and stops at the look-back date', async () => {
    const page = (items: object[], total: number) =>
      new Response(JSON.stringify({ statusCode: 200, data: { items, total_page: total } }), { status: 200 });
    const item = (id: number, date: string) => ({
      address: 'הרצל 5, חיפה',
      dealAmount: 2_000_000,
      dealDate: date,
      assetRoomNum: 3,
      assetArea: 70,
      keyvalue: id,
    });
    const pages = [
      page([item(1, '2026-05-01T00:00:00'), item(2, '2026-04-01T00:00:00')], 3),
      page([item(3, '2026-03-01T00:00:00'), item(4, '2020-01-01T00:00:00')], 3),
    ];
    let calls = 0;
    const provider = new NadlanDealsProvider({ throttleMs: 0, fetchImpl: (async () => pages[calls++]) as typeof fetch });
    const deals = await provider.fetchDeals({ govCode: 4000, cityNameHe: 'חיפה', since: new Date('2026-01-01') });
    expect(deals.map((d) => d.externalId)).toEqual(['1', '2', '3']);
    expect(calls).toBe(2);
  });

  it('fails clearly when blocked or when nothing comes back', async () => {
    const blocked = new NadlanDealsProvider({ fetchImpl: (async () => new Response('no', { status: 403 })) as typeof fetch });
    await expect(blocked.fetchDeals({ govCode: 1, cityNameHe: 'x', since: new Date(0) })).rejects.toBeInstanceOf(NadlanBlockedError);

    const empty = new NadlanDealsProvider({
      throttleMs: 0,
      fetchImpl: (async () => new Response(JSON.stringify({ data: { items: [], total_page: 0 } }))) as typeof fetch,
    });
    await expect(empty.fetchDeals({ govCode: 1, cityNameHe: 'x', since: new Date(0) })).rejects.toThrow(/no deals/);
  });
});
