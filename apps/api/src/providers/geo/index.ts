import { prisma } from '../../lib/prisma';

export interface GeocodeRequest {
  cityId: number;
  streetId?: number | null;
  streetName: string;
  houseNumber: string;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

/** Google Places / GovMap in production. */
export interface GeoProvider {
  geocode(req: GeocodeRequest): Promise<GeoPoint>;
}

function hash(value: string): number {
  let h = 2166136261;
  for (const ch of value) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 0xffffffff;
}

/** Uses seeded street coordinates plus a stable per-house offset of up to ~250m. */
class MockGeoProvider implements GeoProvider {
  async geocode(req: GeocodeRequest): Promise<GeoPoint> {
    const street = req.streetId
      ? await prisma.street.findUnique({ where: { id: req.streetId } })
      : await prisma.street.findFirst({ where: { cityId: req.cityId, nameHe: req.streetName } });
    const base = street ?? (await prisma.city.findUniqueOrThrow({ where: { id: req.cityId } }));
    const seed = `${req.cityId}:${req.streetName}:${req.houseNumber}`;
    return {
      lat: base.lat + (hash(seed) - 0.5) * 0.0045,
      lng: base.lng + (hash(`${seed}#`) - 0.5) * 0.0045,
    };
  }
}

export const geoProvider: GeoProvider = new MockGeoProvider();
