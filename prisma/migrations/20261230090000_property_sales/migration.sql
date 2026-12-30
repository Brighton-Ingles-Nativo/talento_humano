-- CreateTable
CREATE TABLE "property_lots" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "project" TEXT NOT NULL,
    "stage" TEXT NOT NULL,
    "block" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "area" DECIMAL(12,2) NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,

    CONSTRAINT "property_lots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_buyers" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "document" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,

    CONSTRAINT "sale_buyers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "property_sales" (
    "id" UUID NOT NULL,
    "lotId" UUID NOT NULL,
    "buyerId" UUID NOT NULL,
    "advisorId" UUID NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "initial" DECIMAL(12,2) NOT NULL,
    "installments" INTEGER NOT NULL,
    "months" INTEGER NOT NULL,
    "firstDue" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "soldAt" TIMESTAMP(3),

    CONSTRAINT "property_sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_contracts" (
    "saleId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "content" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "sale_contracts_pkey" PRIMARY KEY ("saleId")
);

-- CreateTable
CREATE TABLE "sale_payments" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "reference" TEXT NOT NULL,
    "paidOn" DATE NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_payments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "property_lots_companyId_project_stage_block_number_key" ON "property_lots"("companyId", "project", "stage", "block", "number");

-- CreateIndex
CREATE UNIQUE INDEX "sale_buyers_companyId_document_key" ON "sale_buyers"("companyId", "document");

-- CreateIndex
CREATE UNIQUE INDEX "property_sales_lotId_key" ON "property_sales"("lotId");

-- CreateIndex
CREATE UNIQUE INDEX "sale_payments_companyId_reference_key" ON "sale_payments"("companyId", "reference");

-- AddForeignKey
ALTER TABLE "property_lots" ADD CONSTRAINT "property_lots_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_buyers" ADD CONSTRAINT "sale_buyers_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_sales" ADD CONSTRAINT "property_sales_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "property_lots"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_sales" ADD CONSTRAINT "property_sales_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "sale_buyers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "property_sales" ADD CONSTRAINT "property_sales_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_contracts" ADD CONSTRAINT "sale_contracts_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "property_sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_contracts" ADD CONSTRAINT "sale_contracts_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "property_sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_payments" ADD CONSTRAINT "sale_payments_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
