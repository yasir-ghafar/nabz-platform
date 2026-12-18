-- Align user PK / FK columns with Prisma schema (UUID) without dropping the primary key.
-- Foreign keys are dropped first so Postgres can alter column types safely.

-- DropForeignKey
ALTER TABLE "donor_profiles" DROP CONSTRAINT "donor_profiles_userId_fkey";

-- DropForeignKey
ALTER TABLE "blood_requests" DROP CONSTRAINT "blood_requests_request_id_fkey";

-- AlterTable
ALTER TABLE "users" ALTER COLUMN "id" SET DATA TYPE UUID USING "id"::uuid;

-- AlterTable
ALTER TABLE "donor_profiles" ALTER COLUMN "userId" SET DATA TYPE UUID USING "userId"::uuid;

-- AlterTable
ALTER TABLE "blood_requests" ALTER COLUMN "request_id" SET DATA TYPE UUID USING "request_id"::uuid;

-- CreateTable
CREATE TABLE "blood_banks" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "opens_at" TIME(6),
    "closes_at" TIME(6),
    "is_24h" BOOLEAN NOT NULL DEFAULT false,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "blood_banks_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "blood_banks_city_area_idx" ON "blood_banks"("city", "area");

-- AddForeignKey
ALTER TABLE "donor_profiles" ADD CONSTRAINT "donor_profiles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;