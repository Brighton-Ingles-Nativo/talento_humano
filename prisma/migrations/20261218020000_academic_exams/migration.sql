-- CreateTable
CREATE TABLE "academic_questions" (
    "id" UUID NOT NULL,
    "companyId" UUID NOT NULL,
    "category" VARCHAR(80) NOT NULL,
    "prompt" TEXT NOT NULL,
    "options" TEXT[],
    "correct" INTEGER,

    CONSTRAINT "academic_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_exams" (
    "id" UUID NOT NULL,
    "courseId" UUID NOT NULL,
    "nodeId" UUID,
    "title" VARCHAR(180) NOT NULL,
    "minutes" INTEGER NOT NULL,
    "tries" INTEGER NOT NULL,
    "minimum" INTEGER NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "academic_exams_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exam_items" (
    "examId" UUID NOT NULL,
    "questionId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "weight" INTEGER NOT NULL,

    CONSTRAINT "exam_items_pkey" PRIMARY KEY ("examId","questionId")
);

-- CreateTable
CREATE TABLE "exam_attempts" (
    "id" UUID NOT NULL,
    "examId" UUID NOT NULL,
    "employeeId" UUID NOT NULL,
    "number" INTEGER NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "submittedAt" TIMESTAMPTZ(3),
    "answers" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "marks" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "score" DOUBLE PRECISION,
    "retake" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "exam_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "academic_questions_companyId_category_idx" ON "academic_questions"("companyId", "category");

-- CreateIndex
CREATE UNIQUE INDEX "academic_exams_courseId_title_key" ON "academic_exams"("courseId", "title");

-- CreateIndex
CREATE UNIQUE INDEX "exam_attempts_examId_employeeId_number_key" ON "exam_attempts"("examId", "employeeId", "number");

-- AddForeignKey
ALTER TABLE "academic_questions" ADD CONSTRAINT "academic_questions_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "companies"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_exams" ADD CONSTRAINT "academic_exams_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_exams" ADD CONSTRAINT "academic_exams_nodeId_fkey" FOREIGN KEY ("nodeId") REFERENCES "course_nodes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_items" ADD CONSTRAINT "exam_items_examId_fkey" FOREIGN KEY ("examId") REFERENCES "academic_exams"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_items" ADD CONSTRAINT "exam_items_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "academic_questions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_examId_fkey" FOREIGN KEY ("examId") REFERENCES "academic_exams"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exam_attempts" ADD CONSTRAINT "exam_attempts_employeeId_fkey" FOREIGN KEY ("employeeId") REFERENCES "employees"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
