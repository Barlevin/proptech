import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { importDeals } from '../modules/deals/deals.importer';
import { createDealsProvider, FileDealsProvider, type DealsSource } from '../providers/deals';

const USAGE = `Usage: pnpm --filter @proptech/api deals:import --city=<slug|all> [options]

  --source=file|nadlan   Where to read deals from (default: DEALS_PROVIDER env, "mock" imports nothing)
  --file=<path>          CSV or JSON export (required with --source=file)
  --city=<slug|all>      City slug (e.g. tel-aviv) or "all" for every city with a gov_code
  --months=<n>           Look-back window in months (default 84 = 7 years)
  --keep-seed            Do not delete the seeded demo deals of the city after importing
  --dry-run              Fetch and validate only
`;

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (!hit) return undefined;
  return hit.includes('=') ? hit.slice(hit.indexOf('=') + 1) : 'true';
}

async function main() {
  const source = (arg('source') ?? env.DEALS_PROVIDER) as DealsSource | 'mock';
  const citySlug = arg('city');
  if (source === 'mock' || !citySlug || arg('help')) {
    console.log(source === 'mock' ? 'DEALS_PROVIDER is "mock": pass --source=file or --source=nadlan.\n' : '');
    console.log(USAGE);
    process.exitCode = source === 'mock' || !citySlug ? 1 : 0;
    return;
  }

  const provider = createDealsProvider(source, { file: arg('file') });
  const slugs =
    citySlug === 'all'
      ? (await prisma.city.findMany({ where: { govCode: { not: null } }, select: { slug: true } })).map((c) => c.slug)
      : [citySlug];

  for (const slug of slugs) {
    const summary = await importDeals(prisma, provider, slug, {
      months: arg('months') ? Number(arg('months')) : undefined,
      replaceSeed: arg('keep-seed') === undefined,
      dryRun: arg('dry-run') !== undefined,
    });
    console.log(JSON.stringify(summary));
    if (provider instanceof FileDealsProvider && provider.lastReport.skipped.length > 0) {
      const { skipped, total } = provider.lastReport;
      console.warn(`  skipped ${skipped.length}/${total} invalid rows, e.g.:`);
      skipped.slice(0, 5).forEach((s) => console.warn(`    row ${s.row}: ${s.reason}`));
    }
  }
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
