-- AlterTable
ALTER TABLE "course_enrollments" ADD COLUMN     "automatic" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "courses" ADD COLUMN     "areaId" UUID;

-- AddForeignKey
ALTER TABLE "courses" ADD CONSTRAINT "courses_areaId_fkey" FOREIGN KEY ("areaId") REFERENCES "branch_areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
