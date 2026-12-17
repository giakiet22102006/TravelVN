ALTER TABLE "LoyaltyTransaction" ADD COLUMN "seq" INTEGER NOT NULL DEFAULT 1;
DROP INDEX "LoyaltyTransaction_userId_orderId_type_key";
CREATE UNIQUE INDEX "LoyaltyTransaction_userId_orderId_type_seq_key" ON "LoyaltyTransaction"("userId", "orderId", "type", "seq");
CREATE UNIQUE INDEX "Review_userId_tourId_active_key" ON "Review"("userId", "tourId") WHERE "deleted" = false;
