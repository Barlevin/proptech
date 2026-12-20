import crypto from 'node:crypto';
import { logger } from '../../lib/logger';
import { parseDealDate } from './file';
import type { DealsProvider, FetchDealsRequest, RawDeal } from './types';

/**
 * Best-effort client for the backend that powers https://www.nadlan.gov.il (Tax Authority deals).
 *
 * IMPORTANT: this does NOT work today. The site's own client (checked in its public JavaScript) signs every
 * `/deal-data` request with a reCAPTCHA Enterprise token, receives gzip+base64 responses, and the API answers
 * 405 / 403 / empty pages without a valid token. Calls made without one return zero rows. Getting a token
 * would mean defeating the site's bot protection, which this project deliberately does not do.
 *
 * Also, nadlan.gov.il's terms of use (https://www.nadlan.gov.il/?view=termsofprivacy) forbid any commercial or
 * non-personal use of the site's data without prior written approval from the Survey of Israel (Mapi), so
 * do not load data from this site into the product without that approval.
 *
 * The code is kept only as a reference for the response field mapping (unverified). Use the file provider
 * (CSV/JSON import of data you are licensed to use) to load real deals.
 */
export class NadlanBlockedError extends Error {
  constructor(status: number) {
    super(
      `nadlan.gov.il rejected the request (HTTP ${status}). The unofficial API is probably blocking automated access; ` +
        'export the deals and import them with --source=file instead.',
    );
    this.name = 'NadlanBlockedError';
  }
}

export interface NadlanOptions {
  baseUrl?: string;
  /** Delay between page requests, to stay polite. */
  throttleMs?: number;
  maxPages?: number;
  maxRetries?: number;
  fetchImpl?: typeof fetch;
}

type Item = Record<string, unknown>;

const first = (item: Item, keys: string[]): unknown => {
  const lower = new Map(Object.keys(item).map((k) => [k.toLowerCase(), k]));
  for (const key of keys) {
    const real = lower.get(key.toLowerCase());
    if (real && item[real] !== null && item[real] !== '') return item[real];
  }
  return undefined;
};

const toNumber = (v: unknown) => {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : NaN;
};

/** "דיזנגוף 180, תל אביב-יפו" -> "דיזנגוף". Strips house numbers and the trailing city. */
export function streetFromAddress(address: string): string {
  const beforeComma = address.split(',')[0] ?? address;
  return beforeComma.replace(/\s+\d+[א-ת]?(\s*[-/]\s*\d+)?\s*$/u, '').trim();
}

export function mapNadlanItem(item: Item): RawDeal | null {
  const address = String(first(item, ['address', 'fulladress', 'fulladdress']) ?? '');
  const street = streetFromAddress(address);
  const price = toNumber(first(item, ['dealamount', 'deal_amount', 'price']));
  const sqm = toNumber(first(item, ['assetarea', 'asset_area', 'area', 'dealarea']));
  const rooms = toNumber(first(item, ['assetroomnum', 'asset_room_num', 'rooms']));
  const dealDate = parseDealDate(first(item, ['dealdate', 'deal_date', 'dealdatetime']));
  if (!street || !dealDate || !(price > 0) || !(sqm > 0) || !(rooms > 0)) return null;

  const floorRaw = first(item, ['floorno', 'floor_no', 'floor']);
  const floor = floorRaw === undefined ? NaN : toNumber(String(floorRaw).replace('קרקע', '0'));
  const year = toNumber(first(item, ['yearbuilt', 'year_built', 'buildingyear', 'buildyear']));
  const lat = toNumber(first(item, ['lat', 'latitude']));
  const lng = toNumber(first(item, ['lng', 'lon', 'longitude']));
  const gush = String(first(item, ['gush', 'blockparcel', 'parcelnum']) ?? '-');

  const id = first(item, ['keyvalue', 'objectid', 'id']);
  return {
    externalId:
      id != null
        ? String(id)
        : crypto.createHash('sha1').update([address, price, sqm, dealDate.toISOString()].join('|')).digest('hex').slice(0, 24),
    street,
    rooms,
    sqm: Math.round(sqm),
    price: Math.round(price),
    dealDate,
    blockParcel: gush,
    lat: Number.isFinite(lat) ? lat : null,
    lng: Number.isFinite(lng) ? lng : null,
    buildYear: Number.isFinite(year) && year > 1800 ? year : null,
    floor: Number.isFinite(floor) ? floor : null,
  };
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class NadlanDealsProvider implements DealsProvider {
  readonly source = 'nadlan' as const;
  private readonly baseUrl: string;
  private readonly throttleMs: number;
  private readonly maxPages: number;
  private readonly maxRetries: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: NadlanOptions = {}) {
    this.baseUrl = (options.baseUrl ?? 'https://api.nadlan.gov.il').replace(/\/$/, '');
    this.throttleMs = options.throttleMs ?? 800;
    this.maxPages = options.maxPages ?? 300;
    this.maxRetries = options.maxRetries ?? 3;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  private async requestPage(req: FetchDealsRequest, page: number): Promise<{ items: Item[]; totalPages: number }> {
    const body = {
      MoreAssestsType: 0,
      FillterRoomNum: 0,
      GridDisplayType: 0,
      ResultLable: req.cityNameHe,
      ResultType: 1,
      ObjectID: String(req.govCode),
      ObjectIDNum: req.govCode,
      CurrentLavel: 2,
      PageNo: page,
      OrderByFilter: 'DEALDATETIME',
      OrderByDescending: true,
      Distance: 0,
    };

    for (let attempt = 0; ; attempt++) {
      try {
        const res = await this.fetchImpl(`${this.baseUrl}/deal-data`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'User-Agent': 'Mozilla/5.0 (compatible; PropTechDealsImporter/1.0)',
            Origin: 'https://www.nadlan.gov.il',
            Referer: 'https://www.nadlan.gov.il/',
          },
          body: JSON.stringify(body),
        });
        if (res.status === 403 || res.status === 429) throw new NadlanBlockedError(res.status);
        if (!res.ok) throw new Error(`nadlan.gov.il responded with HTTP ${res.status}`);
        const json = (await res.json()) as { data?: { items?: Item[]; total_page?: number } };
        return { items: json.data?.items ?? [], totalPages: json.data?.total_page ?? 0 };
      } catch (err) {
        if (err instanceof NadlanBlockedError || attempt >= this.maxRetries) throw err;
        await sleep(1000 * 2 ** attempt);
      }
    }
  }

  async fetchDeals(req: FetchDealsRequest): Promise<RawDeal[]> {
    const deals: RawDeal[] = [];
    for (let page = 1; page <= this.maxPages; page++) {
      const { items, totalPages } = await this.requestPage(req, page);
      if (items.length === 0) {
        if (page === 1) {
          throw new Error(
            `nadlan.gov.il returned no deals for ${req.cityNameHe} (code ${req.govCode}). ` +
              'The locality identifier may be wrong, or access may be blocked. Use --source=file as a fallback.',
          );
        }
        break;
      }
      let reachedOld = false;
      for (const item of items) {
        const deal = mapNadlanItem(item);
        if (!deal) continue;
        if (deal.dealDate < req.since) {
          reachedOld = true;
          continue;
        }
        deals.push(deal);
      }
      logger.info({ page, totalPages, kept: deals.length }, '[nadlan] page fetched');
      // Results are ordered newest first, so a page containing old deals means we are done.
      if (reachedOld || page >= totalPages) break;
      await sleep(this.throttleMs);
    }
    return deals;
  }
}
