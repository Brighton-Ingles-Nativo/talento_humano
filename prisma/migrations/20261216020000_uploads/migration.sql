DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'companies' AND column_name = 'logo') THEN
    IF EXISTS (SELECT 1 FROM companies WHERE logo IS NOT NULL) THEN
      RAISE EXCEPTION 'Run pnpm db:uploads before deploying this migration';
    END IF;
    ALTER TABLE companies ADD COLUMN logo_path TEXT, DROP COLUMN logo;
  END IF;
END $$;
