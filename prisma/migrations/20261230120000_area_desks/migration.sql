-- CreateTable
CREATE TABLE "buyer_contacts" (
    "id" UUID NOT NULL,
    "buyerId" UUID NOT NULL,
    "advisorId" UUID NOT NULL,
    "lotId" UUID,
    "project" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "note" TEXT NOT NULL,
    "nextDate" DATE,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "buyer_contacts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "contract_revisions" (
    "saleId" UUID NOT NULL,
    "version" INTEGER NOT NULL,
    "authorId" UUID NOT NULL,
    "status" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_revisions_pkey" PRIMARY KEY ("saleId","version")
);

-- CreateTable
CREATE TABLE "sale_files" (
    "id" UUID NOT NULL,
    "saleId" UUID NOT NULL,
    "authorId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sale_files_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "buyer_contacts_advisorId_buyerId_idx" ON "buyer_contacts"("advisorId", "buyerId");

-- CreateIndex
CREATE INDEX "sale_files_saleId_idx" ON "sale_files"("saleId");

-- AddForeignKey
ALTER TABLE "buyer_contacts" ADD CONSTRAINT "buyer_contacts_buyerId_fkey" FOREIGN KEY ("buyerId") REFERENCES "sale_buyers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_contacts" ADD CONSTRAINT "buyer_contacts_advisorId_fkey" FOREIGN KEY ("advisorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyer_contacts" ADD CONSTRAINT "buyer_contacts_lotId_fkey" FOREIGN KEY ("lotId") REFERENCES "property_lots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_revisions" ADD CONSTRAINT "contract_revisions_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "sale_contracts"("saleId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "contract_revisions" ADD CONSTRAINT "contract_revisions_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_files" ADD CONSTRAINT "sale_files_saleId_fkey" FOREIGN KEY ("saleId") REFERENCES "property_sales"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_files" ADD CONSTRAINT "sale_files_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "contract_revisions" ("saleId", "version", "authorId", "status", "content", "createdAt")
SELECT "saleId", "version", "authorId", "status", "content", "updatedAt" FROM "sale_contracts";
