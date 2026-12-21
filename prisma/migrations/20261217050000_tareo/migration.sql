-- CreateTable
CREATE TABLE "timesheet_periods" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "start" DATE NOT NULL,
    "end" DATE NOT NULL,
    "frequency" VARCHAR(15) NOT NULL,
    "status" VARCHAR(15) NOT NULL DEFAULT 'ABIERTO',
    "version" INTEGER NOT NULL DEFAULT 1,
    "fingerprint" TEXT,
    "snapshot" JSONB,

    CONSTRAINT "timesheet_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "timesheet_events" (
    "id" UUID NOT NULL,
    "periodId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "action" VARCHAR(20) NOT NULL,
    "reason" TEXT NOT NULL,
    "reviewKey" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "timesheet_events_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "timesheet_periods_companyId_start_key" ON "timesheet_periods"("companyId", "start");

-- CreateIndex
CREATE INDEX "timesheet_events_periodId_createdAt_idx" ON "timesheet_events"("periodId", "createdAt");

-- AddForeignKey
ALTER TABLE "timesheet_periods" ADD CONSTRAINT "timesheet_periods_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheet_events" ADD CONSTRAINT "timesheet_events_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "timesheet_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "timesheet_events" ADD CONSTRAINT "timesheet_events_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
