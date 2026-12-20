/**
 * Official street list per locality, from the Israeli open-data portal (data.gov.il, "רשימת רחובות").
 * Open data: no licence restriction, unlike nadlan.gov.il deals.
 */
const STREETS_RESOURCE_ID = 'a7296d1a-f8c9-4b70-96c2-6ebb4352f8e3';
const DATASTORE_URL = 'https://data.gov.il/api/3/action/datastore_search';

interface StreetRecord {
  שם_רחוב?: string;
}

/** Trims, collapses whitespace and drops blanks / duplicates, keeping the original order. */
export function cleanStreetNames(names: (string | undefined | null)[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const name = raw?.replace(/\s+/g, ' ').trim();
    if (!name || seen.has(name)) continue;
    seen.add(name);
    out.push(name);
  }
  return out;
}

/** Fetches the official street names of a locality (CBS code, e.g. 182 = אבן יהודה). */
export async function fetchGovStreets(govCode: number, fetchImpl: typeof fetch = fetch): Promise<string[]> {
  const url =
    `${DATASTORE_URL}?resource_id=${STREETS_RESOURCE_ID}&limit=5000` +
    `&filters=${encodeURIComponent(JSON.stringify({ סמל_ישוב: govCode }))}`;
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`data.gov.il responded ${res.status}`);
  const body = (await res.json()) as { success?: boolean; result?: { records?: StreetRecord[] } };
  const records = body.result?.records;
  if (!body.success || !records) throw new Error('Unexpected data.gov.il response');
  const names = cleanStreetNames(records.map((r) => r.שם_רחוב));
  if (names.length === 0) throw new Error(`No streets found for locality code ${govCode}`);
  return names;
}
