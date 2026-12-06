-- AlterTable
ALTER TABLE "appointments" ADD COLUMN     "orderId" TEXT;

-- AlterTable
ALTER TABLE "therapist_profiles" ADD COLUMN     "priceCents" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "appointments_orderId_key" ON "appointments"("orderId");

-- AddForeignKey
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "orders"("id") ON DELETE SET NULL ON UPDATE CASCADE;

