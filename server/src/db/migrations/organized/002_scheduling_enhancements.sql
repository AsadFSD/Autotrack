-- ============================================================================
-- Migration: Scheduling System Enhancements
-- Purpose: Add scheduling-related columns to service_center_branches
-- Features: Operating hours, services supported, availability status, rating
-- ============================================================================

BEGIN;

-- Add scheduling columns to service_center_branches
ALTER TABLE service_center_branches
  ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS services_supported TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3,2) DEFAULT 0;

-- Add constraint for availability_status
ALTER TABLE service_center_branches
  DROP CONSTRAINT IF EXISTS scb_availability_check;
  
ALTER TABLE service_center_branches
  ADD CONSTRAINT scb_availability_check 
  CHECK (availability_status IN ('open', 'busy', 'closed'));

-- Add indexes for efficient queries
CREATE INDEX IF NOT EXISTS idx_branches_availability ON service_center_branches (availability_status);
CREATE INDEX IF NOT EXISTS idx_branches_rating ON service_center_branches (rating DESC);

COMMENT ON COLUMN service_center_branches.operating_hours IS 'JSONB storing daily operating hours';
COMMENT ON COLUMN service_center_branches.services_supported IS 'Array of service types supported by this branch';
COMMENT ON COLUMN service_center_branches.availability_status IS 'Current availability: open, busy, closed';
COMMENT ON COLUMN service_center_branches.rating IS 'Average rating from 0.00 to 5.00';

COMMIT;
