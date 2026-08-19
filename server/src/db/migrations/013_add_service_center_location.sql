-- Migration: Add service center location and details fields
-- Adds missing columns to service_centers table for location tracking and service management
-- Safe to run multiple times

BEGIN;

-- Add missing columns to service_centers
ALTER TABLE service_centers
  ADD COLUMN IF NOT EXISTS owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS city TEXT,
  ADD COLUMN IF NOT EXISTS address TEXT,
  ADD COLUMN IF NOT EXISTS phone TEXT,
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS latitude NUMERIC(10, 8),
  ADD COLUMN IF NOT EXISTS longitude NUMERIC(11, 8),
  ADD COLUMN IF NOT EXISTS services TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS opening_time TIME DEFAULT '08:00:00',
  ADD COLUMN IF NOT EXISTS closing_time TIME DEFAULT '18:00:00',
  ADD COLUMN IF NOT EXISTS is_open BOOLEAN DEFAULT true,
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3, 2) DEFAULT 0,
  ADD COLUMN IF NOT EXISTS total_reviews INTEGER DEFAULT 0,
  ADD COLUMN IF NOT EXISTS availability_status TEXT DEFAULT 'open';

-- Create indexes for location-based queries
CREATE INDEX IF NOT EXISTS idx_service_centers_city ON service_centers (city);
CREATE INDEX IF NOT EXISTS idx_service_centers_location ON service_centers (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_service_centers_owner ON service_centers (owner_user_id);

-- Add constraints if they don't exist
ALTER TABLE service_centers
  DROP CONSTRAINT IF EXISTS sc_status_check,
  ADD CONSTRAINT sc_status_check CHECK (status IN ('active', 'suspended', 'under_review'));

ALTER TABLE service_centers
  DROP CONSTRAINT IF EXISTS sc_trust_check,
  ADD CONSTRAINT sc_trust_check CHECK (trust_level IN ('low', 'medium', 'high'));

COMMIT;
