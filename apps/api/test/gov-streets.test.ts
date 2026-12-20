import { describe, expect, it } from 'vitest';
import { cleanStreetNames, fetchGovStreets } from '../src/lib/gov-streets';
import { EVEN_YEHUDA_STREETS } from '../prisma/even-yehuda-streets';

function fakeFetch(body: unknown, ok = true): typeof fetch {
  return (async () => ({ ok, status: ok ? 200 : 500, json: async () => body })) as unknown as typeof fetch;
}

describe('cleanStreetNames', () => {
  it('trims, collapses whitespace, and drops blanks and duplicates', () => {
    expect(cleanStreetNames([' הרצל ', 'הרצל', '', undefined, 'שדרות   בן גוריון'])).toEqual([
      'הרצל',
      'שדרות בן גוריון',
    ]);
  });
});

describe('fetchGovStreets', () => {
  it('returns the cleaned street names of a locality', async () => {
    const body = { success: true, result: { records: [{ שם_רחוב: 'אגמון ' }, { שם_רחוב: 'אדם' }] } };
    expect(await fetchGovStreets(182, fakeFetch(body))).toEqual(['אגמון', 'אדם']);
  });

  it('fails clearly on an empty locality or an error response', async () => {
    await expect(fetchGovStreets(1, fakeFetch({ success: true, result: { records: [] } }))).rejects.toThrow(
      /No streets/,
    );
    await expect(fetchGovStreets(1, fakeFetch({}, false))).rejects.toThrow(/500/);
  });
});

describe('EVEN_YEHUDA_STREETS snapshot', () => {
  it('is a deduplicated official list', () => {
    expect(EVEN_YEHUDA_STREETS.length).toBeGreaterThan(150);
    expect(new Set(EVEN_YEHUDA_STREETS).size).toBe(EVEN_YEHUDA_STREETS.length);
    expect(EVEN_YEHUDA_STREETS).toContain('אגמון');
  });
});
