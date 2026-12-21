-- CreateTable
CREATE TABLE "wellness_activities" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "status" TEXT NOT NULL,
    "budget" INTEGER NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "wellness_activities_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "wellness_entries" (
    "id" UUID NOT NULL,
    "activityId" UUID NOT NULL,
    "title" TEXT NOT NULL,
    "date" DATE NOT NULL,
    "amount" INTEGER,
    "path" TEXT,
    "filename" TEXT,

    CONSTRAINT "wellness_entries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "wellness_activities_companyId_date_idx" ON "wellness_activities"("companyId", "date");

-- CreateIndex
CREATE INDEX "wellness_entries_activityId_idx" ON "wellness_entries"("activityId");

-- AddForeignKey
ALTER TABLE "wellness_activities" ADD CONSTRAINT "wellness_activities_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wellness_activities" ADD CONSTRAINT "wellness_activities_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wellness_entries" ADD CONSTRAINT "wellness_entries_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "wellness_activities"("id") ON DELETE CASCADE ON UPDATE CASCADE;
