BEGIN;

-- Remove legacy telematics objects
DROP TABLE IF EXISTS telematics_logs CASCADE;
DROP TABLE IF EXISTS telematics_devices CASCADE;

-- Users must have names
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS first_name TEXT,
  ADD COLUMN IF NOT EXISTS last_name TEXT;

UPDATE users
SET first_name = COALESCE(NULLIF(first_name, ''), split_part(COALESCE(name, email), ' ', 1)),
    last_name = COALESCE(NULLIF(last_name, ''), NULLIF(split_part(COALESCE(name, ''), ' ', 2), ''), 'User')
WHERE first_name IS NULL OR last_name IS NULL OR first_name = '' OR last_name = '';

ALTER TABLE users
  ALTER COLUMN first_name SET NOT NULL,
  ALTER COLUMN last_name SET NOT NULL;

-- Vehicle VIN immutable and globally unique
ALTER TABLE vehicles
  ALTER COLUMN vin SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public' AND tablename = 'vehicles' AND indexname = 'vehicles_vin_unique_idx'
  ) THEN
    CREATE UNIQUE INDEX vehicles_vin_unique_idx ON vehicles (vin);
  END IF;
END $$;

-- Service record display-critical constraints
UPDATE service_records
SET created_at = COALESCE(created_at, updated_at, now());

UPDATE service_records
SET description = 'No description provided'
WHERE description IS NULL OR btrim(description) = '';

ALTER TABLE service_records
  ALTER COLUMN created_at SET NOT NULL,
  ALTER COLUMN description SET NOT NULL;

-- Backfill missing assignments as explicit unassigned record
INSERT INTO service_record_assignments (service_record_id, member_id, role, contribution_notes, contribution_weight, credited, created_at)
SELECT sr.id, scm.id, 'technician', 'Backfilled assignment', 1.0, false, now()
FROM service_records sr
JOIN LATERAL (
  SELECT id
  FROM service_center_members m
  WHERE m.service_center_id = sr.service_center_id
    AND m.branch_id = sr.branch_id
  ORDER BY m.created_at ASC
  LIMIT 1
) scm ON TRUE
LEFT JOIN service_record_assignments sra ON sra.service_record_id = sr.id
WHERE sra.id IS NULL;

COMMIT;
