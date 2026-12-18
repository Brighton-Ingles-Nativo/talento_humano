-- AlterTable
ALTER TABLE "employment_contracts" ADD COLUMN     "vacationCredit" INTEGER NOT NULL DEFAULT 0;

-- CreateTable
CREATE TABLE "labor_documents" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "digest" TEXT NOT NULL,
    "signedPath" TEXT,
    "signedDigest" TEXT,
    "signedAt" TIMESTAMPTZ(3),
    "signedBy" TEXT,
    "receivedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "periodId" UUID,

    CONSTRAINT "labor_documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "labor_documents_contractId_periodId_key" ON "labor_documents"("contractId", "periodId");

-- AddForeignKey
ALTER TABLE "labor_documents" ADD CONSTRAINT "labor_documents_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "labor_documents" ADD CONSTRAINT "labor_documents_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "timesheet_periods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
