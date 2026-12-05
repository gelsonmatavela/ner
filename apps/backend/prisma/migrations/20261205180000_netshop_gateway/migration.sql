-- DropIndex
DROP INDEX "ledger_entries_payoutId_idx";

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "attemptCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "checkoutUrl" TEXT,
ADD COLUMN     "provider" TEXT,
ADD COLUMN     "providerChargeId" TEXT;

-- AlterTable
ALTER TABLE "payouts" ADD COLUMN     "attemptCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "provider" TEXT,
ADD COLUMN     "providerPayload" JSONB,
ADD COLUMN     "providerPayoutId" TEXT;

-- CreateIndex
CREATE INDEX "payments_providerChargeId_idx" ON "payments"("providerChargeId");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_payoutId_key" ON "ledger_entries"("payoutId");

-- CreateIndex
CREATE INDEX "payouts_providerPayoutId_idx" ON "payouts"("providerPayoutId");

