BEGIN;

CREATE TABLE "branch_areas" (
  "id" UUID NOT NULL,
  "branch_id" UUID NOT NULL REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "name" VARCHAR(120) NOT NULL,
  CONSTRAINT "branch_areas_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "branch_areas_branch_id_name_key" ON "branch_areas" ("branch_id", "name");

-- Keep original spellings and historical schedules, including areas without openings.
LOCK TABLE "openings", "employment_contracts", "schedule_defaults" IN SHARE ROW EXCLUSIVE MODE;
INSERT INTO "branch_areas" ("id", "branch_id", "name")
SELECT gen_random_uuid(), branch_id, area FROM (
  SELECT branch_id, area FROM openings
  UNION SELECT branch_id, area FROM employment_contracts
  UNION SELECT "branchId", area FROM schedule_defaults
) existing;

ALTER TABLE "openings" ADD CONSTRAINT "openings_branch_id_area_fkey"
  FOREIGN KEY ("branch_id", "area") REFERENCES "branch_areas" ("branch_id", "name")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "employment_contracts" ADD CONSTRAINT "employment_contracts_branch_id_area_fkey"
  FOREIGN KEY ("branch_id", "area") REFERENCES "branch_areas" ("branch_id", "name")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "schedule_defaults" ADD CONSTRAINT "schedule_defaults_branchId_area_fkey"
  FOREIGN KEY ("branchId", "area") REFERENCES "branch_areas" ("branch_id", "name")
  ON DELETE RESTRICT ON UPDATE CASCADE;
COMMIT;
