import { prisma } from '../lib/prisma';
import { fetchGovStreets } from '../lib/gov-streets';

const USAGE = `Usage: pnpm --filter @proptech/api city:add --gov-code=<n> --slug=<slug> --name-he=<name> --lat=<n> --lng=<n> [--name-en=<name>]

Creates (or updates) a city and its official street list from data.gov.il.
Street coordinates are not published, so every street gets the city centre until a geocoder is wired in.

  e.g. city:add --gov-code=182 --slug=even-yehuda --name-he="אבן יהודה" --name-en="Even Yehuda" --lat=32.2667 --lng=34.8883
`;

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

async function main() {
  const govCode = Number(arg('gov-code'));
  const slug = arg('slug');
  const nameHe = arg('name-he');
  const lat = Number(arg('lat'));
  const lng = Number(arg('lng'));
  if (!Number.isInteger(govCode) || !slug || !nameHe || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    console.log(USAGE);
    process.exitCode = 1;
    return;
  }

  const streets = await fetchGovStreets(govCode);
  const city = await prisma.city.upsert({
    where: { slug },
    update: { govCode, nameHe, lat, lng },
    create: { slug, nameHe, nameEn: arg('name-en') ?? nameHe, lat, lng, govCode },
  });
  const result = await prisma.street.createMany({
    data: streets.map((s) => ({ cityId: city.id, nameHe: s, nameEn: s, lat, lng })),
    skipDuplicates: true,
  });
  console.log(JSON.stringify({ city: slug, govCode, streetsFetched: streets.length, streetsAdded: result.count }));
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
