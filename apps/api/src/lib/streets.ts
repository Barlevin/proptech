const PREFIXES = /^(רחוב|רח'|רח׳|שדרות|שד'|שד׳|דרך|סמטת|כיכר|שכונת)\s+/u;

/** Canonical form used to compare street names across sources ("שדרות רוטשילד" == "רוטשילד"). */
export function normalizeStreet(name: string): string {
  return name
    .trim()
    .replace(/["'״׳`]/g, '')
    .replace(/[-–]/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(PREFIXES, '')
    .trim()
    .toLowerCase();
}

export function sameStreet(a: string, b: string): boolean {
  return normalizeStreet(a) === normalizeStreet(b);
}
