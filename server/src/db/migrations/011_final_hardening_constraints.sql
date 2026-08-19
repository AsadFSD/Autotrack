BEGIN;

-- Canonical integrity/index pass (idempotent).
CREATE INDEX IF NOT EXISTS idx_vehicles_vin_hardening ON vehicles (vin);
CREATE INDEX IF NOT EXISTS idx_service_records_vehicle_hardening ON service_records (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_service_records_branch_hardening ON service_records (branch_id);
CREATE INDEX IF NOT EXISTS idx_ownership_owner_hardening ON vehicle_ownership_history (owner_id);
CREATE INDEX IF NOT EXISTS idx_verifications_vehicle_hardening ON vehicle_verifications (vehicle_id);

-- Enforce exactly one active owner row per vehicle.
CREATE UNIQUE INDEX IF NOT EXISTS idx_vehicle_single_active_owner
  ON vehicle_ownership_history (vehicle_id)
  WHERE end_date IS NULL;

-- Prevent duplicate suggestion rows for the same slot.
CREATE UNIQUE INDEX IF NOT EXISTS idx_maintenance_suggestions_unique_slot
  ON maintenance_suggestions (vehicle_id, branch_id, suggested_date_time);

-- Strengthen service-record assignment uniqueness.
CREATE UNIQUE INDEX IF NOT EXISTS idx_service_record_assignment_unique_member
  ON service_record_assignments (service_record_id, member_id);

COMMIT;
