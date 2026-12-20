-- AlterTable
ALTER TABLE "cities" ADD COLUMN "gov_code" INTEGER;

-- AlterTable
ALTER TABLE "government_deals"
  ADD COLUMN "lat" DOUBLE PRECISION,
  ADD COLUMN "lng" DOUBLE PRECISION,
  ADD COLUMN "source" TEXT NOT NULL DEFAULT 'seed',
  ADD COLUMN "external_id" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "government_deals_source_external_id_key" ON "government_deals"("source", "external_id");

-- CBS locality codes for the cities shipped with the seed data.
UPDATE "cities" SET "gov_code" = 5000 WHERE "slug" = 'tel-aviv';
UPDATE "cities" SET "gov_code" = 8600 WHERE "slug" = 'ramat-gan';
UPDATE "cities" SET "gov_code" = 6400 WHERE "slug" = 'herzliya';
UPDATE "cities" SET "gov_code" = 8700 WHERE "slug" = 'raanana';
UPDATE "cities" SET "gov_code" = 3000 WHERE "slug" = 'jerusalem';
UPDATE "cities" SET "gov_code" = 4000 WHERE "slug" = 'haifa';
UPDATE "cities" SET "gov_code" = 8300 WHERE "slug" = 'rishon-lezion';
UPDATE "cities" SET "gov_code" = 7900 WHERE "slug" = 'petah-tikva';
UPDATE "cities" SET "gov_code" = 7400 WHERE "slug" = 'netanya';
UPDATE "cities" SET "gov_code" = 9000 WHERE "slug" = 'beer-sheva';
