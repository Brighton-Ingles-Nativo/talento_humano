-- CreateEnum
CREATE TYPE "InterviewMode" AS ENUM ('PRESENCIAL', 'VIRTUAL', 'TELEFONICA');

-- CreateEnum
CREATE TYPE "InterviewStatus" AS ENUM ('PROGRAMADA', 'REALIZADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "InterviewResult" AS ENUM ('FAVORABLE', 'NO_FAVORABLE', 'NO_ASISTIO');

-- CreateTable
CREATE TABLE "interviews" (
    "id" UUID NOT NULL,
    "application_id" UUID NOT NULL,
    "interviewer_id" UUID NOT NULL,
    "scheduled_at" TIMESTAMPTZ(3) NOT NULL,
    "mode" "InterviewMode" NOT NULL,
    "location" VARCHAR(500) NOT NULL,
    "notes" VARCHAR(1000) NOT NULL,
    "status" "InterviewStatus" NOT NULL DEFAULT 'PROGRAMADA',
    "result" "InterviewResult",
    "feedback" VARCHAR(1000),
    "version" INTEGER NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "interviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "interviews_application_id_scheduled_at_idx" ON "interviews"("application_id", "scheduled_at");

CREATE UNIQUE INDEX "interview_instructor_slot" ON "interviews" ("interviewer_id", "scheduled_at") WHERE "status" = 'PROGRAMADA';
CREATE UNIQUE INDEX "interview_application_slot" ON "interviews" ("application_id", "scheduled_at") WHERE "status" = 'PROGRAMADA';

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_application_id_fkey" FOREIGN KEY ("application_id") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "interviews" ADD CONSTRAINT "interviews_interviewer_id_fkey" FOREIGN KEY ("interviewer_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
