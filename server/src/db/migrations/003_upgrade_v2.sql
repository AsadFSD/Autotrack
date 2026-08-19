
-- Safe to run multiple times (IF NOT EXISTS / DO NOTHING patterns)

BEGIN;

-- Add license_plate to vehicles if missing
ALTER TABLE vehicles
  ADD COLUMN IF NOT EXISTS license_plate TEXT;

-- Add interval_months to maintenance_schedules
ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS interval_months INTEGER;

-- Add last_performed_mileage to maintenance_schedules
ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS last_performed_mileage INTEGER;

-- Add next_due_mileage to maintenance_schedules
ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS next_due_mileage INTEGER;

-- Add notes to maintenance_schedules
ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS notes TEXT;

-- Ensure notifications has title/message columns (payload fallback)
-- The model uses payload->>'title' so no schema change needed.

-- Add action column to audit_logs if missing
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS action TEXT;
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS entity_type TEXT;
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS entity_id UUID;
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS details TEXT;
ALTER TABLE audit_logs
  ADD COLUMN IF NOT EXISTS ip_address TEXT;

COMMIT;
