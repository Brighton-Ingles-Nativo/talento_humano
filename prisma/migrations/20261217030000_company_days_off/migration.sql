-- CreateTable
CREATE TABLE "company_days_off" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "date" DATE NOT NULL,
    "name" VARCHAR(80) NOT NULL,
    "kind" VARCHAR(20) NOT NULL,

    CONSTRAINT "company_days_off_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "company_days_off_companyId_date_key" ON "company_days_off"("companyId", "date");

-- AddForeignKey
ALTER TABLE "company_days_off" ADD CONSTRAINT "company_days_off_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;
