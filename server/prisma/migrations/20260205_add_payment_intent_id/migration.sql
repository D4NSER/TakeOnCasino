-- Add paymentIntentId for Stripe idempotency
ALTER TABLE "Transaction" ADD COLUMN "paymentIntentId" TEXT;
CREATE UNIQUE INDEX "Transaction_paymentIntentId_key" ON "Transaction"("paymentIntentId");
