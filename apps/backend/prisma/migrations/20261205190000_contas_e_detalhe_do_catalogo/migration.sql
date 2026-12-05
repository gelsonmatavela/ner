-- AlterTable
ALTER TABLE "catalog_items" ADD COLUMN     "description" TEXT,
ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "location" TEXT,
ADD COLUMN     "maxPerOrder" INTEGER NOT NULL DEFAULT 10;

