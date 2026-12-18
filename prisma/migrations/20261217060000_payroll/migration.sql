-- CreateTable
CREATE TABLE "salary_changes" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "effective" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "salary_changes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pay_period_events" (
    "periodId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "status" VARCHAR(16) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "fingerprint" TEXT NOT NULL,
    "snapshot" JSONB,

    CONSTRAINT "pay_period_events_pkey" PRIMARY KEY ("periodId","version")
);

-- CreateIndex
CREATE INDEX "salary_changes_contractId_effective_idx" ON "salary_changes"("contractId", "effective");

-- AddForeignKey
ALTER TABLE "salary_changes" ADD CONSTRAINT "salary_changes_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "salary_changes" ADD CONSTRAINT "salary_changes_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pay_period_events" ADD CONSTRAINT "pay_period_events_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "timesheet_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pay_period_events" ADD CONSTRAINT "pay_period_events_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
