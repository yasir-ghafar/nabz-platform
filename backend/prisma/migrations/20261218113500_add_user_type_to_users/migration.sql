-- CreateEnum
CREATE TYPE "user_type" AS ENUM ('admin', 'user');

-- AlterTable
ALTER TABLE "users" ADD COLUMN "user_type" "user_type" NOT NULL DEFAULT 'user';