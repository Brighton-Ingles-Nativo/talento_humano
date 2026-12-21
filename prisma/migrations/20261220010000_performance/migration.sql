-- AlterTable
ALTER TABLE "employment_contracts" ADD COLUMN     "supervisorId" UUID;

-- CreateTable
CREATE TABLE "review_periods" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "start" DATE NOT NULL,
    "end" DATE NOT NULL,

    CONSTRAINT "review_periods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_forms" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "questions" JSONB NOT NULL,

    CONSTRAINT "review_forms_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "worker_reviews" (
    "id" UUID NOT NULL,
    "periodId" UUID NOT NULL,
    "formId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "supervisorId" UUID,
    "branch" TEXT NOT NULL,
    "area" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "selfWeight" INTEGER NOT NULL,
    "objective" TEXT NOT NULL,
    "assignedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "selfScores" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "selfComment" TEXT NOT NULL DEFAULT '',
    "selfAt" TIMESTAMPTZ(3),
    "managerScores" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "managerComment" TEXT NOT NULL DEFAULT '',
    "managerAt" TIMESTAMPTZ(3),
    "feedback" TEXT NOT NULL DEFAULT '',
    "plan" TEXT NOT NULL DEFAULT '',
    "deadline" DATE,
    "resolved" BOOLEAN NOT NULL DEFAULT false,
    "decision" TEXT NOT NULL DEFAULT '',
    "reviewedAt" TIMESTAMPTZ(3),
    "reviewedBy" TEXT,
    "version" INTEGER NOT NULL DEFAULT 1,

    CONSTRAINT "worker_reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "review_periods_companyId_title_key" ON "review_periods"("companyId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "review_forms_companyId_title_key" ON "review_forms"("companyId", "title");

-- CreateIndex
CREATE INDEX "worker_reviews_employeeId_idx" ON "worker_reviews"("employeeId");

-- CreateIndex
CREATE INDEX "worker_reviews_supervisorId_idx" ON "worker_reviews"("supervisorId");

-- CreateIndex
CREATE UNIQUE INDEX "worker_reviews_periodId_employeeId_key" ON "worker_reviews"("periodId", "employeeId");

-- AddForeignKey
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "employees"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_periods" ADD CONSTRAINT "review_periods_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_forms" ADD CONSTRAINT "review_forms_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reviews" ADD CONSTRAINT "worker_reviews_periodId_fkey" FOREIGN KEY ("periodId") REFERENCES "review_periods"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reviews" ADD CONSTRAINT "worker_reviews_formId_fkey" FOREIGN KEY ("formId") REFERENCES "review_forms"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reviews" ADD CONSTRAINT "worker_reviews_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "worker_reviews" ADD CONSTRAINT "worker_reviews_supervisorId_fkey" FOREIGN KEY ("supervisorId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
