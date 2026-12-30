ALTER TABLE "property_lots"
  ADD COLUMN "sourceKey" TEXT,
  ADD COLUMN "inventoryStatus" TEXT NOT NULL DEFAULT 'Disponible',
  ADD COLUMN "review" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "coordinates" TEXT;
CREATE UNIQUE INDEX "property_lots_companyId_sourceKey_key" ON "property_lots"("companyId", "sourceKey");
