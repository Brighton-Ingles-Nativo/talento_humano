-- On existing installations, export and verify all PDFs before removing the binary column.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = current_schema() AND table_name = 'applications' AND column_name = 'resume'
  ) THEN
    IF EXISTS (SELECT 1 FROM applications) THEN
      RAISE EXCEPTION 'Run pnpm db:resumes before deploying this migration';
    END IF;
    ALTER TABLE applications ADD COLUMN resume_path TEXT NOT NULL, DROP COLUMN resume;
  END IF;
END $$;
