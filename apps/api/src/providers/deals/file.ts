import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { z } from 'zod';
import type { DealsProvider, FetchDealsRequest, RawDeal, SkippedRow } from './types';

/**
 * Accepted column names (case-insensitive), first match wins. Works for CSV headers and JSON keys.
 * Hebrew headers match the ones used by the Tax Authority exports.
 */
const COLUMN_ALIASES = {
  externalId: ['externalid', 'external_id', 'id', 'deal_id', 'מזהה'],
  city: ['city', 'settlement', 'עיר', 'יישוב', 'ישוב'],
  street: ['street', 'רחוב'],
  rooms: ['rooms', 'room_count', 'חדרים', 'מספר חדרים'],
  sqm: ['sqm', 'area', 'area_sqm', 'sqft', 'שטח', 'שטח במ"ר'],
  price: ['price', 'dealprice', 'deal_price', 'amount', 'מחיר', 'שווי', 'תמורה'],
  dealDate: ['dealdate', 'deal_date', 'date', 'תאריך', 'תאריך עסקה'],
  blockParcel: ['blockparcel', 'block_parcel', 'gush_chelka', 'gush', 'גוש/חלקה', 'גוש חלקה', 'גוש'],
  lat: ['lat', 'latitude'],
  lng: ['lng', 'lon', 'longitude'],
  buildYear: ['buildyear', 'build_year', 'year_built', 'שנת בניה', 'שנת בנייה'],
  floor: ['floor', 'קומה'],
} as const;
type Column = keyof typeof COLUMN_ALIASES;

export type DealsFileFormat = 'csv' | 'json';

export interface ParsedDeals {
  deals: RawDeal[];
  /** Rows dropped because they were invalid, with the reason. */
  skipped: SkippedRow[];
  /** Hebrew city names found in the file, when it has a city column. */
  cities: Set<string>;
  /** City of each deal, aligned with `deals`; only present when the file has a city column. */
  dealCities: (string | null)[];
}

/** Minimal RFC 4180 CSV parser (quotes, escaped quotes, CRLF). Auto-detects `,`, `;` or tab. */
export function parseCsv(text: string): string[][] {
  const clean = text.replace(/^\uFEFF/, '');
  const firstLine = clean.split(/\r?\n/, 1)[0] ?? '';
  const delimiter = [',', ';', '\t'].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  );
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (quoted) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(cell);
      cell = '';
      if (row.some((c) => c.trim() !== '')) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim() !== '')) rows.push(row);
  return rows;
}

function normalizeKey(key: string) {
  return key.trim().toLowerCase();
}

function pickColumn(record: Record<string, unknown>, column: Column): unknown {
  for (const alias of COLUMN_ALIASES[column]) {
    if (alias in record && record[alias] !== '' && record[alias] != null) return record[alias];
  }
  return undefined;
}

const num = (v: unknown) => {
  if (typeof v === 'number') return v;
  if (typeof v !== 'string') return NaN;
  return Number(v.replace(/[,\s₪]/g, ''));
};

/** ISO (`2024-05-31`), `31/05/2024` or `31.05.2024`. */
export function parseDealDate(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;
  const v = value.trim();
  const dmy = v.match(/^(\d{1,2})[/.](\d{1,2})[/.](\d{4})$/);
  const date = dmy ? new Date(Date.UTC(Number(dmy[3]), Number(dmy[2]) - 1, Number(dmy[1]))) : new Date(v);
  return Number.isNaN(date.getTime()) ? null : date;
}

const optionalInt = z.number().int().nullable();

const dealSchema = z.object({
  street: z.string().trim().min(1),
  rooms: z.number().min(0.5).max(20),
  sqm: z.number().int().min(10).max(2000),
  price: z.number().int().min(50_000).max(500_000_000),
  dealDate: z.date(),
  blockParcel: z.string().trim(),
  lat: z.number().min(29).max(34).nullable(),
  lng: z.number().min(34).max(36).nullable(),
  buildYear: optionalInt.refine((y) => y == null || (y >= 1800 && y <= new Date().getFullYear() + 3)),
  floor: optionalInt.refine((f) => f == null || (f >= -5 && f <= 150)),
});

function nullableNumber(v: unknown) {
  if (v === undefined || v === '') return null;
  const n = num(v);
  return Number.isFinite(n) ? n : Number.NaN;
}

function contentHash(parts: unknown[]) {
  return crypto.createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 24);
}

export function normalizeRecords(records: Record<string, unknown>[]): ParsedDeals {
  const deals: RawDeal[] = [];
  const dealCities: (string | null)[] = [];
  const skipped: SkippedRow[] = [];
  const cities = new Set<string>();

  records.forEach((raw, index) => {
    const record: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(raw)) record[normalizeKey(k)] = v;
    const row = index + 1;

    const candidate = {
      street: String(pickColumn(record, 'street') ?? ''),
      rooms: num(pickColumn(record, 'rooms')),
      sqm: Math.round(num(pickColumn(record, 'sqm'))),
      price: Math.round(num(pickColumn(record, 'price'))),
      dealDate: parseDealDate(pickColumn(record, 'dealDate')),
      blockParcel: String(pickColumn(record, 'blockParcel') ?? ''),
      lat: nullableNumber(pickColumn(record, 'lat')),
      lng: nullableNumber(pickColumn(record, 'lng')),
      buildYear: nullableNumber(pickColumn(record, 'buildYear')),
      floor: nullableNumber(pickColumn(record, 'floor')),
    };
    const parsed = dealSchema.safeParse(candidate);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      skipped.push({ row, reason: `${issue.path.join('.') || 'row'}: ${issue.message}` });
      return;
    }
    const d = parsed.data;
    const city = pickColumn(record, 'city');
    const cityName = typeof city === 'string' ? city.trim() : null;
    if (cityName) cities.add(cityName);

    const providedId = pickColumn(record, 'externalId');
    deals.push({
      externalId: providedId != null ? String(providedId) : contentHash([cityName, d.street, d.rooms, d.sqm, d.price, d.dealDate.toISOString(), d.blockParcel]),
      street: d.street,
      rooms: d.rooms,
      sqm: d.sqm,
      price: d.price,
      dealDate: d.dealDate,
      blockParcel: d.blockParcel || '-',
      lat: d.lat,
      lng: d.lng,
      buildYear: d.buildYear,
      floor: d.floor,
    });
    dealCities.push(cityName);
  });

  return { deals, skipped, cities, dealCities };
}

export function parseDealsContent(content: string, format: DealsFileFormat): ParsedDeals {
  if (format === 'json') {
    const data: unknown = JSON.parse(content);
    const list = Array.isArray(data) ? data : (data as { deals?: unknown }).deals;
    if (!Array.isArray(list)) throw new Error('JSON must be an array of deals or an object with a "deals" array');
    return normalizeRecords(list as Record<string, unknown>[]);
  }
  const [header, ...rows] = parseCsv(content);
  if (!header) throw new Error('CSV file is empty');
  const records = rows.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i]?.trim() ?? ''])));
  return normalizeRecords(records);
}

export function formatFromPath(file: string): DealsFileFormat {
  const ext = path.extname(file).toLowerCase();
  if (ext === '.json') return 'json';
  if (ext === '.csv' || ext === '.tsv' || ext === '.txt') return 'csv';
  throw new Error(`Unsupported deals file type "${ext}" (use .csv or .json)`);
}

/** Reads deals from a CSV/JSON export. If the file has a city column, only that city's rows are used. */
export class FileDealsProvider implements DealsProvider {
  readonly source = 'file' as const;
  lastReport: { skipped: SkippedRow[]; total: number } = { skipped: [], total: 0 };

  constructor(private readonly file: string) {}

  async fetchDeals(req: FetchDealsRequest): Promise<RawDeal[]> {
    const content = await fs.readFile(this.file, 'utf8');
    const parsed = parseDealsContent(content, formatFromPath(this.file));
    this.lastReport = { skipped: parsed.skipped, total: parsed.deals.length + parsed.skipped.length };
    const hasCities = parsed.cities.size > 0;
    return parsed.deals.filter(
      (d, i) =>
        d.dealDate >= req.since && (!hasCities || parsed.dealCities[i] === null || parsed.dealCities[i] === req.cityNameHe),
    );
  }
}
