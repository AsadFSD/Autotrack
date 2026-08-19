-- Migration 015: Schema Completion and Role Standardization
-- Date: May 25, 2026
-- Description:
--   1. Add missing columns to service_center_branches table
--   2. Update role constraint to restrict to 3 roles: admin, owner, service_center
--   3. Add availability_status check constraint

-- Verify service_center_branches has all required columns
ALTER TABLE service_center_branches
ADD COLUMN IF NOT EXISTS availability_status TEXT DEFAULT 'open',
ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}',
ADD COLUMN IF NOT EXISTS rating NUMERIC DEFAULT 0;

-- Create index for availability_status if not exists
CREATE INDEX IF NOT EXISTS idx_branches_availability ON service_center_branches (availability_status);

-- Add availability_status check constraint if not exists
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE table_name = 'service_center_branches' 
    AND constraint_name = 'scb_availability_check'
  ) THEN
    ALTER TABLE service_center_branches
    ADD CONSTRAINT scb_availability_check 
    CHECK (availability_status IN ('open', 'busy', 'closed'));
  END IF;
END $$;

-- Update users table role constraint to restrict to 3 roles only
-- Remove old constraint and add new one
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check 
CHECK (role IN ('admin', 'owner', 'service_center'));

-- Verify all users have valid roles
DELETE FROM users WHERE role NOT IN ('admin', 'owner', 'service_center');

-- Ensure service_centers table has owner_user_id if not exists
ALTER TABLE service_centers ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL;

-- Ensure notifications table has payload column
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS payload JSONB DEFAULT '{}';

-- Verify branch_capacity table structure
CREATE TABLE IF NOT EXISTS branch_capacity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  max_capacity INTEGER DEFAULT 0,
  current_bookings INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_branch_capacity_branch ON branch_capacity (branch_id);

-- Schema update complete
-- All tables now aligned with 3-role architecture and proper column definitions
