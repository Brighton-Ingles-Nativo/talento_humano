-- CreateTable
CREATE TABLE "companies" (
    "id" UUID NOT NULL,
    "ruc" VARCHAR(11) NOT NULL,
    "legal_name" VARCHAR(200) NOT NULL,
    "trade_name" VARCHAR(200),
    "address" VARCHAR(250),
    "department" VARCHAR(100),
    "province" VARCHAR(100),
    "district" VARCHAR(100),
    "phone" VARCHAR(30),
    "email" VARCHAR(254),
    "active" BOOLEAN NOT NULL DEFAULT true,
    "logo" BYTEA,
    "logo_updated_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "companies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "branches" (
    "id" UUID NOT NULL,
    "company_id" UUID NOT NULL,
    "code" VARCHAR(30) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "address" VARCHAR(250),
    "department" VARCHAR(100),
    "province" VARCHAR(100),
    "district" VARCHAR(100),
    "phone" VARCHAR(30),
    "is_main" BOOLEAN NOT NULL DEFAULT false,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "branches_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "companies_ruc_key" ON "companies"("ruc");

-- CreateIndex
CREATE INDEX "branches_company_id_active_idx" ON "branches"("company_id", "active");

-- CreateIndex
CREATE UNIQUE INDEX "branches_company_id_code_key" ON "branches"("company_id", "code");

-- AddForeignKey
ALTER TABLE "branches" ADD CONSTRAINT "branches_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Una sola sede principal activa por empresa.
CREATE UNIQUE INDEX "branches_one_main_per_company" ON "branches" ("company_id") WHERE "is_main" = true;
ALTER TABLE "branches" ADD CONSTRAINT "branches_main_must_be_active" CHECK (NOT "is_main" OR "active");
