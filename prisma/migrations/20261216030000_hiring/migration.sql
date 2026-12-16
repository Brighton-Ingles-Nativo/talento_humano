-- AlterEnum
ALTER TYPE "ApplicationStatus" ADD VALUE 'CONTRATADA';

-- AlterTable
ALTER TABLE "users" ADD COLUMN     "activation_hash" CHAR(64),
ADD COLUMN     "activation_until" TIMESTAMPTZ(3);

-- AlterTable
ALTER TABLE "openings" ADD COLUMN     "filled" INTEGER NOT NULL DEFAULT 0;
ALTER TABLE "openings" ADD CONSTRAINT "opening_capacity" CHECK ("filled" >= 0 AND "filled" <= "vacancies");

-- CreateTable
CREATE TABLE "employees" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "dni" CHAR(8) NOT NULL,
    "full_name" VARCHAR(180) NOT NULL,
    "phone" VARCHAR(25) NOT NULL,
    "birth_date" DATE NOT NULL,
    "address" VARCHAR(250) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employees_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "employment_contracts" (
    "id" UUID NOT NULL,
    "employee_id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "area" VARCHAR(120) NOT NULL,
    "position" VARCHAR(150) NOT NULL,
    "contract_type" VARCHAR(80) NOT NULL,
    "start_date" DATE NOT NULL,
    "end_date" DATE,
    "monthly_salary" DECIMAL(12,2) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "employment_contracts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "employees_company_id_dni_key" ON "employees"("company_id", "dni");

-- CreateIndex
CREATE UNIQUE INDEX "employees_company_id_user_id_key" ON "employees"("company_id", "user_id");

-- CreateIndex
CREATE UNIQUE INDEX "employment_contracts_application_id_key" ON "employment_contracts"("application_id");

-- CreateIndex
CREATE INDEX "employment_contracts_employee_id_idx" ON "employment_contracts"("employee_id");

-- CreateIndex
CREATE INDEX "employment_contracts_branch_id_idx" ON "employment_contracts"("branch_id");

-- CreateIndex
CREATE UNIQUE INDEX "users_activation_hash_key" ON "users"("activation_hash");

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employees" ADD CONSTRAINT "employees_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_employee_id_fkey" FOREIGN KEY ("employee_id") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
