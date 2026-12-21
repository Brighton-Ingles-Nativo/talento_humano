BEGIN;
LOCK TABLE "courses" IN ACCESS EXCLUSIVE MODE;
CREATE TABLE "_BranchAreaToCourse" (
  "A" UUID NOT NULL REFERENCES "branch_areas"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "B" UUID NOT NULL REFERENCES "courses"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "_BranchAreaToCourse_AB_pkey" PRIMARY KEY ("A", "B")
);
CREATE INDEX "_BranchAreaToCourse_B_index" ON "_BranchAreaToCourse"("B");
INSERT INTO "_BranchAreaToCourse" ("A", "B")
SELECT "areaId", "id" FROM "courses" WHERE "areaId" IS NOT NULL;
ALTER TABLE "courses" DROP COLUMN "areaId";
COMMIT;
