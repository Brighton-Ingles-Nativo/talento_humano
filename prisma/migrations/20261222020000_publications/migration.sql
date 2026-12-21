-- CreateTable
CREATE TABLE "publications" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "activityId" UUID,
    "kind" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "priority" TEXT NOT NULL,
    "anonymous" BOOLEAN NOT NULL,
    "questions" JSONB NOT NULL,
    "files" JSONB NOT NULL,
    "start" TIMESTAMPTZ(3) NOT NULL,
    "end" TIMESTAMPTZ(3),

    CONSTRAINT "publications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deliveries" (
    "publicationId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "readAt" TIMESTAMPTZ(3),

    CONSTRAINT "deliveries_pkey" PRIMARY KEY ("publicationId","employeeId")
);

-- CreateTable
CREATE TABLE "survey_responses" (
    "id" UUID NOT NULL,
    "publicationId" UUID NOT NULL,
    "employeeId" UUID,
    "answers" TEXT[],

    CONSTRAINT "survey_responses_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "publications_companyId_kind_start_idx" ON "publications"("companyId", "kind", "start");

-- CreateIndex
CREATE INDEX "deliveries_employeeId_done_idx" ON "deliveries"("employeeId", "done");

-- CreateIndex
CREATE INDEX "survey_responses_publicationId_idx" ON "survey_responses"("publicationId");

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "publications" ADD CONSTRAINT "publications_activityId_fkey" FOREIGN KEY ("activityId") REFERENCES "wellness_activities"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deliveries" ADD CONSTRAINT "deliveries_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "survey_responses" ADD CONSTRAINT "survey_responses_publicationId_fkey" FOREIGN KEY ("publicationId") REFERENCES "publications"("id") ON DELETE CASCADE ON UPDATE CASCADE;
