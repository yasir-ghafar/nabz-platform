-- CreateEnum
CREATE TYPE "urgency" AS ENUM ('critical', 'urgent', 'normal');

-- CreateEnum
CREATE TYPE "request_status" AS ENUM ('open', 'fulfilled', 'cancelled', 'expired');

-- CreateTable
CREATE TABLE "blood_requests" (
    "id" TEXT NOT NULL,
    "request_id" TEXT NOT NULL,
    "patient_name" TEXT NOT NULL,
    "hospital_name" TEXT NOT NULL,
    "city" TEXT NOT NULL DEFAULT '',
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "blood_type" "blood_type" NOT NULL,
    "units" INTEGER NOT NULL,
    "urgency" "urgency" NOT NULL DEFAULT 'urgent',
    "status" "request_status" NOT NULL DEFAULT 'open',
    "notify_radius_km" DOUBLE PRECISION NOT NULL DEFAULT 10,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "blood_requests_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey
ALTER TABLE "blood_requests" ADD CONSTRAINT "blood_requests_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
