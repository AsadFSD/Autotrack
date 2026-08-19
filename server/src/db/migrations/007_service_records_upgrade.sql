-- Migration 007: Add missing columns & sync aliases
BEGIN;

-- service_records: additional columns used by the newer service form
ALTER TABLE service_records
  ADD COLUMN IF NOT EXISTS service_date      DATE,
  ADD COLUMN IF NOT EXISTS parts_replaced    TEXT,
  ADD COLUMN IF NOT EXISTS technician_notes  TEXT,
  ADD COLUMN IF NOT EXISTS invoice_url       TEXT;

-- Back-fill service_date from legacy date column
UPDATE service_records SET service_date = date WHERE service_date IS NULL AND date IS NOT NULL;

-- vehicles: engine_type alias + soft-delete flag + license_plate
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS engine_type TEXT,
  ADD COLUMN IF NOT EXISTS is_active   BOOLEAN DEFAULT true;

UPDATE vehicles SET engine_type = engine WHERE engine_type IS NULL AND engine IS NOT NULL;

-- maintenance_schedules: interval_months, mileage aliases, notification flag, service_type alias
ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS notification_sent     BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS interval_months       INTEGER,
  ADD COLUMN IF NOT EXISTS last_performed_mileage INTEGER,
  ADD COLUMN IF NOT EXISTS next_due_mileage      INTEGER,
  ADD COLUMN IF NOT EXISTS service_type          TEXT,
  ADD COLUMN IF NOT EXISTS notes                 TEXT;

-- Back-fill service_type from title
UPDATE maintenance_schedules
  SET service_type = title
WHERE service_type IS NULL AND title IS NOT NULL;

COMMIT;
