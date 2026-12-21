-- AlterTable
ALTER TABLE "worker_reviews" ADD COLUMN     "continuity" TEXT;

-- CreateTable
CREATE TABLE "upward_answers" (
    "reviewId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "scores" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "comment" TEXT NOT NULL DEFAULT '',
    "sentAt" TIMESTAMPTZ(3),

    CONSTRAINT "upward_answers_pkey" PRIMARY KEY ("reviewId","employeeId")
);

-- AddForeignKey
ALTER TABLE "upward_answers" ADD CONSTRAINT "upward_answers_reviewId_fkey" FOREIGN KEY ("reviewId") REFERENCES "worker_reviews"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "upward_answers" ADD CONSTRAINT "upward_answers_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
