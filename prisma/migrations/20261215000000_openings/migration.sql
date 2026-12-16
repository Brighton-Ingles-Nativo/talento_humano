-- CreateEnum
CREATE TYPE "OpeningStatus" AS ENUM ('PENDIENTE', 'APROBADA', 'PUBLICADA', 'CERRADA');

-- CreateTable
CREATE TABLE "openings" (
    "id" UUID NOT NULL,
    "branch_id" UUID NOT NULL,
    "title" VARCHAR(150) NOT NULL,
    "area" VARCHAR(120) NOT NULL,
    "vacancies" INTEGER NOT NULL,
    "requirements" TEXT NOT NULL,
    "status" "OpeningStatus" NOT NULL DEFAULT 'PENDIENTE',
    "creator_id" UUID NOT NULL,
    "approver_id" UUID,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "approved_at" TIMESTAMPTZ(3),
    "published_at" TIMESTAMPTZ(3),
    "closed_at" TIMESTAMPTZ(3),

    CONSTRAINT "openings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "openings_branch_id_status_idx" ON "openings"("branch_id", "status");

-- AddForeignKey
ALTER TABLE "openings" ADD CONSTRAINT "openings_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "openings" ADD CONSTRAINT "openings_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "openings" ADD CONSTRAINT "openings_approver_id_fkey" FOREIGN KEY ("approver_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
