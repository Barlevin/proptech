/** One sale transaction as reported to the Tax Authority, normalised for our schema. */
export interface RawDeal {
  /** Id in the source system, or a stable content hash. Makes imports idempotent. */
  externalId: string;
  street: string;
  rooms: number;
  /** Built area in m². */
  sqm: number;
  price: number;
  dealDate: Date;
  /** "gush/chelka" (block/parcel). */
  blockParcel: string;
  lat?: number | null;
  lng?: number | null;
  buildYear?: number | null;
  floor?: number | null;
}

export interface FetchDealsRequest {
  /** CBS locality code. */
  govCode: number;
  cityNameHe: string;
  /** Only deals on or after this date are needed. */
  since: Date;
}

/** A source of government sale transactions (nadlan.gov.il, an exported file, a paid vendor...). */
export interface DealsProvider {
  /** Stored in `government_deals.source`. */
  readonly source: 'nadlan' | 'file';
  fetchDeals(req: FetchDealsRequest): Promise<RawDeal[]>;
}

export interface SkippedRow {
  row: number;
  reason: string;
}
