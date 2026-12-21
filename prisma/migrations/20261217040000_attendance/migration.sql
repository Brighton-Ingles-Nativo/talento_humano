-- CreateTable
CREATE TABLE "attendance_entries" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "version" INTEGER NOT NULL,
    "arrival" VARCHAR(5) NOT NULL,
    "breakStart" VARCHAR(5) NOT NULL,
    "breakEnd" VARCHAR(5) NOT NULL,
    "departure" VARCHAR(5) NOT NULL,
    "source" VARCHAR(12) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "authorId" UUID NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "attendance_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "attendance_requests" (
    "id" UUID NOT NULL,
    "contractId" UUID NOT NULL,
    "start" DATE NOT NULL,
    "end" DATE NOT NULL,
    "kind" VARCHAR(20) NOT NULL,
    "reason" VARCHAR(500) NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 0,
    "version" INTEGER NOT NULL DEFAULT 0,
    "path" TEXT,
    "status" VARCHAR(12) NOT NULL DEFAULT 'PENDIENTE',
    "authorId" UUID NOT NULL,
    "reviewerId" UUID,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reviewedAt" TIMESTAMPTZ(3),

    CONSTRAINT "attendance_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "attendance_entries_contractId_date_version_key" ON "attendance_entries"("contractId", "date", "version");

-- CreateIndex
CREATE INDEX "attendance_requests_contractId_start_end_idx" ON "attendance_requests"("contractId", "start", "end");

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_entries" ADD CONSTRAINT "attendance_entries_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_requests" ADD CONSTRAINT "attendance_requests_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_requests" ADD CONSTRAINT "attendance_requests_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "attendance_requests" ADD CONSTRAINT "attendance_requests_reviewerId_fkey" FOREIGN KEY ("reviewerId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
