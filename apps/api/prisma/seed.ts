import { PrismaClient, type DealType, type Prisma } from '@prisma/client';
import { FINISH_BRANDS, KITCHEN_BRANDS, LEAD_PRICE_ILS, type PropertyTag } from '@proptech/shared';
import { computeValuation, type DealSample } from '../src/modules/valuation/valuation.engine';
import {
  BEDROOM_IMAGES,
  BUILDING_IMAGES,
  CITIES,
  DESCRIPTIONS,
  FIRST_NAMES,
  GOV_CODES,
  HOUSE_IMAGES,
  INTERIOR_IMAGES,
  KITCHEN_IMAGES,
  LAST_NAMES,
} from './seed-data';

const prisma = new PrismaClient();

function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = <T>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)];
const chance = (p: number) => rand() < p;
const between = (min: number, max: number) => min + rand() * (max - min);
const daysAgo = (days: number) => new Date(Date.now() - days * 86400000 - rand() * 86400000);

type ListingSpec = [
  city: string,
  dealType: DealType,
  rooms: number,
  sqm: number,
  lot: number | null,
  floor: number,
  totalFloors: number,
  buildYear: number,
  renovationYear: number | null,
  priceDelta: number,
];

const DEMO_SELLER_LISTING = 8;
const LISTINGS: ListingSpec[] = [
  ['tel-aviv', 'sale', 3, 72, null, 2, 4, 1965, 2021, 0.03],
  ['tel-aviv', 'sale', 3.5, 85, null, 5, 8, 2016, null, -0.05],
  ['tel-aviv', 'sale', 4, 105, null, 7, 12, 2019, null, 0.06],
  ['tel-aviv', 'sale', 2, 52, null, 1, 3, 1958, 2019, 0.02],
  ['tel-aviv', 'sale', 4.5, 128, null, 9, 15, 2021, null, 0.1],
  ['tel-aviv', 'sale', 3, 78, null, 3, 4, 1972, null, -0.08],
  ['tel-aviv', 'sale', 5, 160, null, 12, 12, 2018, null, 0.12],
  ['tel-aviv', 'sale', 3.5, 90, null, 4, 6, 1980, 2018, 0],
  ['tel-aviv', 'sale', 4, 98, null, 4, 6, 1968, 2022, 0.04],
  ['tel-aviv', 'sale', 2.5, 62, null, 2, 5, 1990, 2015, -0.03],
  ['tel-aviv', 'sale', 3, 80, null, 6, 10, 2012, null, 0.05],
  ['tel-aviv', 'sale', 4, 112, null, 3, 7, 2008, 2020, -0.02],
  ['tel-aviv', 'rent', 2, 55, null, 2, 4, 1970, 2020, 0.05],
  ['tel-aviv', 'rent', 3, 75, null, 5, 9, 2014, null, 0],
  ['tel-aviv', 'rent', 4, 100, null, 8, 14, 2020, null, 0.08],
  ['ramat-gan', 'sale', 4, 105, null, 10, 25, 2017, null, -0.04],
  ['ramat-gan', 'sale', 5, 130, null, 14, 30, 2022, null, 0.03],
  ['ramat-gan', 'sale', 3, 75, null, 2, 4, 1975, 2019, -0.06],
  ['ramat-gan', 'sale', 3.5, 90, null, 6, 12, 2010, null, 0.02],
  ['herzliya', 'sale', 6, 220, 450, 0, 2, 2005, 2020, 0.05],
  ['herzliya', 'sale', 4, 115, null, 5, 8, 2019, null, 0],
  ['herzliya', 'sale', 5, 180, 350, 0, 2, 1998, 2017, -0.03],
  ['raanana', 'sale', 6, 240, 500, 0, 2, 2010, null, 0.04],
  ['raanana', 'sale', 4, 110, null, 3, 6, 2016, null, -0.02],
  ['jerusalem', 'sale', 4, 110, null, 2, 4, 1950, 2021, 0.07],
  ['jerusalem', 'sale', 3, 80, null, 1, 3, 1935, 2016, 0],
  ['haifa', 'sale', 4, 100, null, 4, 8, 1985, 2019, -0.05],
  ['netanya', 'sale', 4, 115, null, 15, 20, 2021, null, 0.02],
];

const BUYER_CITIES = [
  'tel-aviv', 'tel-aviv', 'tel-aviv', 'tel-aviv', 'tel-aviv', 'tel-aviv', 'tel-aviv',
  'ramat-gan', 'ramat-gan', 'ramat-gan', 'herzliya', 'herzliya', 'raanana', 'jerusalem',
];

async function clean() {
  await prisma.payment.deleteMany();
  await prisma.match.deleteMany();
  await prisma.propertyView.deleteMany();
  await prisma.propertyImage.deleteMany();
  await prisma.property.deleteMany();
  await prisma.buyerPreferences.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.otpCode.deleteMany();
  await prisma.user.deleteMany();
  await prisma.governmentDeal.deleteMany();
  await prisma.street.deleteMany();
  await prisma.city.deleteMany();
}

async function seedGeo() {
  const cityIds = new Map<string, number>();
  for (const c of CITIES) {
    const city = await prisma.city.create({
      data: {
        slug: c.slug,
        nameHe: c.he,
        nameEn: c.en,
        lat: c.lat,
        lng: c.lng,
        govCode: GOV_CODES[c.slug] ?? null,
        streets: {
          create: c.streets.map((s) => ({ nameHe: s.he, nameEn: s.en, lat: s.lat, lng: s.lng })),
        },
      },
    });
    cityIds.set(c.slug, city.id);
  }
  return cityIds;
}

async function seedDeals(cityIds: Map<string, number>) {
  const totalWeight = CITIES.reduce((s, c) => s + c.dealWeight, 0);
  const deals: Prisma.GovernmentDealCreateManyInput[] = [];
  const thisYear = new Date().getFullYear();
  for (const c of CITIES) {
    const count = Math.round((2400 * c.dealWeight) / totalWeight);
    for (let i = 0; i < count; i++) {
      const street = pick(c.streets);
      const rooms = pick([2, 2.5, 3, 3, 3.5, 4, 4, 4.5, 5, 6]);
      const sqft = Math.round(rooms * 24 + between(-12, 18));
      const buildYear = Math.round(between(1955, thisYear));
      const monthsAgo = between(0, 36);
      const trend = 1 - (monthsAgo / 36) * 0.08;
      const age = buildYear >= thisYear - 6 ? 1.06 : buildYear < 1975 ? 0.94 : 1;
      const price = sqft * c.pricePerSqm * street.premium * trend * age * between(0.88, 1.12);
      deals.push({
        cityId: cityIds.get(c.slug)!,
        city: c.he,
        street: street.he,
        rooms,
        sqft,
        dealPrice: Math.round(price / 1000) * 1000,
        dealDate: new Date(Date.now() - monthsAgo * 30.44 * 86400000),
        blockParcel: `${Math.round(between(6000, 7400))}/${Math.round(between(1, 400))}`,
        buildYear,
        floor: Math.round(between(0, 12)),
        // Roughly within 300 m of the street's reference point, so radius matching works on demo data.
        lat: street.lat + between(-0.003, 0.003),
        lng: street.lng + between(-0.003, 0.003),
        source: 'seed',
      });
    }
  }
  await prisma.governmentDeal.createMany({ data: deals });
  return deals;
}

function tagsFor(spec: ListingSpec): PropertyTag[] {
  const [, dealType, , , lot, , totalFloors, buildYear] = spec;
  const tags = new Set<PropertyTag>();
  if (totalFloors >= 5 || chance(0.2)) tags.add('elevator');
  if (lot || chance(0.6)) tags.add('parking');
  if (!lot && chance(0.75)) tags.add('balcony');
  if (buildYear >= 1993) tags.add('safeRoom');
  if (chance(0.4)) tags.add('storage');
  if (chance(0.85)) tags.add('airConditioning');
  if (tags.has('elevator') && chance(0.3)) tags.add('accessible');
  if (lot) tags.add('garden');
  if (dealType === 'rent' && chance(0.5)) tags.add('furnished');
  if (dealType === 'rent' && chance(0.5)) tags.add('petsAllowed');
  return [...tags];
}

function imagesFor(index: number, isHouse: boolean): string[] {
  const cover = isHouse ? HOUSE_IMAGES[index % HOUSE_IMAGES.length] : INTERIOR_IMAGES[index % INTERIOR_IMAGES.length];
  const second = KITCHEN_IMAGES[index % KITCHEN_IMAGES.length];
  const third = isHouse
    ? INTERIOR_IMAGES[(index + 5) % INTERIOR_IMAGES.length]
    : chance(0.5)
      ? BEDROOM_IMAGES[0]
      : BUILDING_IMAGES[index % BUILDING_IMAGES.length];
  const fourth = INTERIOR_IMAGES[(index + 3) % INTERIOR_IMAGES.length];
  return [cover, second, third, fourth];
}

async function main() {
  if (process.argv.includes('--if-empty') && (await prisma.user.count()) > 0) {
    console.log('Database already has data, skipping seed.');
    return;
  }
  console.log('Seeding…');
  await clean();
  const cityIds = await seedGeo();
  const deals = await seedDeals(cityIds);
  const dealsByCity = new Map<number, DealSample[]>();
  for (const d of deals) {
    const list = dealsByCity.get(d.cityId!) ?? [];
    list.push({
      street: d.street,
      rooms: d.rooms,
      sqft: d.sqft,
      dealPrice: d.dealPrice,
      dealDate: d.dealDate as Date,
      lat: d.lat,
      lng: d.lng,
      buildYear: d.buildYear,
    });
    dealsByCity.set(d.cityId!, list);
  }

  await prisma.user.create({
    data: { role: 'admin', fullName: 'מנהל מערכת', phone: '+972500000000', email: 'admin@proptech.local' },
  });
  const demoSeller = await prisma.user.create({
    data: { role: 'seller', fullName: 'דנה כהן', phone: '+972501111111', email: 'dana@proptech.local' },
  });
  const demoBuyer = await prisma.user.create({
    data: { role: 'buyer', fullName: 'יואב לוי', phone: '+972502222222', email: 'yoav@proptech.local' },
  });

  const sellers = [];
  for (let i = 0; i < 10; i++) {
    sellers.push(
      await prisma.user.create({
        data: {
          role: 'seller',
          fullName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
          phone: `+97250400${String(1000 + i).slice(-4)}`,
        },
      }),
    );
  }

  const propertyIds: { id: string; citySlug: string; dealType: DealType; askingPrice: number }[] = [];
  for (const [index, spec] of LISTINGS.entries()) {
    const [citySlug, dealType, rooms, sqm, lot, floor, totalFloors, buildYear, renovationYear, delta] = spec;
    const city = CITIES.find((c) => c.slug === citySlug)!;
    const cityId = cityIds.get(citySlug)!;
    const isDemo = index === DEMO_SELLER_LISTING;
    const streetSeed = isDemo ? city.streets[0] : pick(city.streets);
    const street = await prisma.street.findFirstOrThrow({ where: { cityId, nameHe: streetSeed.he } });
    const houseNumber = isDemo ? '180' : String(Math.round(between(2, 160)));
    const tags = isDemo
      ? (['elevator', 'balcony', 'airConditioning', 'storage'] as PropertyTag[])
      : tagsFor(spec);

    const geoLat = street.lat + between(-0.002, 0.002);
    const geoLng = street.lng + between(-0.002, 0.002);
    const kitchenBrand = isDemo ? 'Scavolini' : pick(KITCHEN_BRANDS);
    const brands = isDemo
      ? ['Caesarstone', 'Grohe', 'Tadiran']
      : [...new Set([pick(FINISH_BRANDS), pick(FINISH_BRANDS), pick(FINISH_BRANDS)])];

    const valuation = computeValuation(
      {
        dealType,
        rooms,
        sqftBuilt: sqm,
        streetName: street.nameHe,
        floor,
        buildYear,
        renovationYear,
        tags,
        kitchenBrand,
        brands,
        lat: geoLat,
        lng: geoLng,
      },
      dealsByCity.get(cityId) ?? [],
    );
    const estimate = valuation?.estimate ?? 0;
    const step = dealType === 'rent' ? 100 : 10000;
    const askingPrice = Math.round((estimate * (1 + delta)) / step) * step;

    const property = await prisma.property.create({
      data: {
        sellerId: isDemo ? demoSeller.id : sellers[index % sellers.length].id,
        cityId,
        streetId: street.id,
        dealType,
        streetName: street.nameHe,
        houseNumber,
        address: `${street.nameHe} ${houseNumber}, ${city.he}`,
        floor,
        totalFloors,
        geoLat,
        geoLng,
        rooms,
        sqftBuilt: sqm,
        sqftLot: lot,
        basementSqft: lot && chance(0.6) ? Math.round(between(25, 60)) : null,
        buildYear,
        renovationYear,
        kitchenBrand,
        brandsJson: brands,
        tagsJson: tags,
        description: isDemo
          ? 'דירת 4 חדרים משופצת בלב דיזנגוף, קומה רביעית עם מעלית, מרפסת שמש פונה מערבה ומטבח Scavolini חדש.'
          : DESCRIPTIONS[index % DESCRIPTIONS.length],
        askingPrice,
        systemValPrice: estimate || null,
        valuationJson: (valuation ?? undefined) as Prisma.InputJsonValue | undefined,
        businessModel: chance(0.25) ? 'brokerage' : 'diy',
        status: 'active',
        publishedAt: daysAgo(Math.round(between(5, 25))),
        images: {
          create: imagesFor(index, Boolean(lot)).map((url, order) => ({ url, order })),
        },
      },
    });
    propertyIds.push({ id: property.id, citySlug, dealType, askingPrice });
  }
  const demoPropertyId = propertyIds[DEMO_SELLER_LISTING].id;

  await prisma.buyerPreferences.create({
    data: {
      userId: demoBuyer.id,
      cityId: cityIds.get('tel-aviv')!,
      dealType: 'sale',
      minPrice: 2_500_000,
      maxPrice: 7_000_000,
      minRooms: 3,
      requiredTagsJson: ['elevator', 'parking'],
    },
  });

  const recordLike = async (buyerId: string, propertyId: string, paid: boolean, when: Date) => {
    const match = await prisma.match.create({
      data: {
        buyerId,
        propertyId,
        status: 'match',
        createdAt: when,
        paidAccess: paid,
        paidAmount: paid ? LEAD_PRICE_ILS : null,
        paidAt: paid ? new Date(when.getTime() + 3600000) : null,
      },
    });
    if (paid) {
      await prisma.payment.create({
        data: {
          matchId: match.id,
          userId: buyerId,
          amount: LEAD_PRICE_ILS,
          provider: 'mock',
          providerRef: `mock_${match.id.slice(0, 8)}`,
          status: 'succeeded',
          createdAt: when,
          completedAt: new Date(when.getTime() + 3600000),
        },
      });
    }
  };

  // Demo buyer: one unlocked lead and one locked match, so "My matches" has both states.
  const demoBuyerTargets = propertyIds.filter(
    (p) => p.citySlug === 'tel-aviv' && p.dealType === 'sale' && p.id !== demoPropertyId,
  );
  await recordLike(demoBuyer.id, demoBuyerTargets[2].id, true, daysAgo(3));
  await recordLike(demoBuyer.id, demoBuyerTargets[6].id, false, daysAgo(1));

  for (const [i, citySlug] of BUYER_CITIES.entries()) {
    const city = CITIES.find((c) => c.slug === citySlug)!;
    const buyer = await prisma.user.create({
      data: {
        role: 'buyer',
        fullName: `${pick(FIRST_NAMES)} ${pick(LAST_NAMES)}`,
        phone: `+97250300${String(1000 + i).slice(-4)}`,
      },
    });
    const avgUnit = city.pricePerSqm * 90;
    await prisma.buyerPreferences.create({
      data: {
        userId: buyer.id,
        cityId: cityIds.get(citySlug)!,
        dealType: 'sale',
        minPrice: Math.round((avgUnit * 0.5) / 100000) * 100000,
        maxPrice: Math.round((avgUnit * between(1.3, 2.2)) / 100000) * 100000,
        minRooms: pick([2, 3, 3, 4]),
        requiredTagsJson: chance(0.5) ? ['parking'] : ['elevator'],
      },
    });

    const candidates = propertyIds.filter((p) => p.citySlug === citySlug && p.dealType === 'sale');
    for (const p of candidates) {
      const isDemoProperty = p.id === demoPropertyId;
      if (!isDemoProperty && !chance(0.85)) continue;
      const seenAt = daysAgo(Math.round(between(0, 13)));
      await prisma.propertyView.create({ data: { propertyId: p.id, viewerId: buyer.id, createdAt: seenAt } });
      const likes = isDemoProperty ? i % 3 !== 2 : chance(0.45);
      if (likes) {
        await recordLike(buyer.id, p.id, isDemoProperty ? i % 3 === 0 : chance(0.35), seenAt);
      } else {
        await prisma.match.create({
          data: { buyerId: buyer.id, propertyId: p.id, status: 'pass', createdAt: seenAt },
        });
      }
    }
  }

  const [users, properties, matches, payments] = await Promise.all([
    prisma.user.count(),
    prisma.property.count(),
    prisma.match.count(),
    prisma.payment.count(),
  ]);
  console.log(
    `Seeded ${CITIES.length} cities, ${deals.length} government deals, ${users} users, ` +
      `${properties} properties, ${matches} swipes, ${payments} payments.`,
  );
  console.log('Demo logins (SMS code is printed by the API log and shown on screen in dev / DEMO_MODE):');
  console.log('  admin  050-0000000\n  seller 050-1111111\n  buyer  050-2222222');
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
