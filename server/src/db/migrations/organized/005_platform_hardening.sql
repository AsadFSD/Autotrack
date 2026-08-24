-- ============================================================================
-- Migration: Platform Hardening and Schema Integrity
-- Purpose: Add constraints, indexes, and data integrity improvements
-- Features: VIN immutability, role standardization, audit logging
-- ============================================================================

BEGIN;

-- Create audit_logs table for tracking all important actions
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_resource ON audit_logs (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs (created_at DESC);

-- Ensure vehicles.vin is immutable via trigger
CREATE OR REPLACE FUNCTION prevent_vehicle_vin_update()
RETURNS TRIGGER AS $$
BEGIN
  IF OLD.vin IS DISTINCT FROM NEW.vin THEN
    RAISE EXCEPTION 'VIN cannot be modified after creation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS vehicle_vin_immutable ON vehicles;
CREATE TRIGGER vehicle_vin_immutable
BEFORE UPDATE ON vehicles
FOR EACH ROW
EXECUTE FUNCTION prevent_vehicle_vin_update();

-- Add missing columns to maintenance_schedules
ALTER TABLE maintenance_schedules
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES service_centers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS assigned_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS response_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id);

-- Add constraints to maintenance_schedules
ALTER TABLE maintenance_schedules
DROP CONSTRAINT IF EXISTS ms_status_check;

ALTER TABLE maintenance_schedules
ADD CONSTRAINT ms_status_check 
CHECK (status IN ('pending', 'approved', 'completed', 'cancelled', 'rejected'));

ALTER TABLE maintenance_schedules
DROP CONSTRAINT IF EXISTS ms_response_status_check;

ALTER TABLE maintenance_schedules
ADD CONSTRAINT ms_response_status_check 
CHECK (response_status IN ('pending', 'accepted', 'rejected', 'completed'));

-- Indexes for maintenance_schedules
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_to ON maintenance_schedules (assigned_to);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_schedules (status);
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_date ON maintenance_schedules (assigned_date);

-- Standardize user roles constraint
ALTER TABLE users
DROP CONSTRAINT IF EXISTS users_role_check;

ALTER TABLE users
ADD CONSTRAINT users_role_check 
CHECK (role IN ('admin', 'owner', 'service_center'));

-- Add essential indexes for performance
CREATE INDEX IF NOT EXISTS idx_vehicles_vin_hardening ON vehicles (vin);
CREATE INDEX IF NOT EXISTS idx_service_records_vehicle_hardening ON service_records (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notifications_read ON notifications (user_id, read);

COMMENT ON TABLE audit_logs IS 'Centralized audit trail for all platform actions';

COMMIT;
