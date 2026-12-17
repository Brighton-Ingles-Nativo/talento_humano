-- CreateTable
CREATE TABLE "work_shifts" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "start" CHAR(5) NOT NULL,
    "end" CHAR(5) NOT NULL,
    "breakMinutes" INTEGER NOT NULL,

    CONSTRAINT "work_shifts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "work_schedules" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "days" TEXT[],

    CONSTRAINT "work_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "schedule_defaults" (
    "branchId" UUID NOT NULL,
    "area" VARCHAR(120) NOT NULL,
    "since" DATE NOT NULL,
    "scheduleId" UUID,

    CONSTRAINT "schedule_defaults_pkey" PRIMARY KEY ("branchId","area","since")
);

-- CreateTable
CREATE TABLE "schedule_assignments" (
    "contractId" UUID NOT NULL,
    "since" DATE NOT NULL,
    "scheduleId" UUID,

    CONSTRAINT "schedule_assignments_pkey" PRIMARY KEY ("contractId","since")
);

-- CreateTable
CREATE TABLE "shift_exceptions" (
    "contractId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "shiftId" UUID,

    CONSTRAINT "shift_exceptions_pkey" PRIMARY KEY ("contractId","date")
);

-- CreateIndex
CREATE UNIQUE INDEX "work_shifts_companyId_name_key" ON "work_shifts"("companyId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "work_schedules_companyId_name_key" ON "work_schedules"("companyId", "name");

-- AddForeignKey
ALTER TABLE "work_shifts" ADD CONSTRAINT "work_shifts_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_defaults" ADD CONSTRAINT "schedule_defaults_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_defaults" ADD CONSTRAINT "schedule_defaults_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "work_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_assignments" ADD CONSTRAINT "schedule_assignments_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "schedule_assignments" ADD CONSTRAINT "schedule_assignments_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "work_schedules"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_exceptions" ADD CONSTRAINT "shift_exceptions_contractId_fkey" FOREIGN KEY ("contractId") REFERENCES "employment_contracts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shift_exceptions" ADD CONSTRAINT "shift_exceptions_shiftId_fkey" FOREIGN KEY ("shiftId") REFERENCES "work_shifts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
