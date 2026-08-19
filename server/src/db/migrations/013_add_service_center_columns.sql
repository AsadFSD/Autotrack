-- Migration: Add missing service center columns for location and details
-- Applied: May 22, 2026

ALTER TABLE service_centers
  ADD COLUMN owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  ADD COLUMN city TEXT,
  ADD COLUMN address TEXT,
  ADD COLUMN phone TEXT,
  ADD COLUMN email TEXT,
  ADD COLUMN latitude NUMERIC(10, 8),
  ADD COLUMN longitude NUMERIC(11, 8),
  ADD COLUMN services TEXT[] DEFAULT '{}',
  ADD COLUMN opening_time TIME DEFAULT '08:00:00',
  ADD COLUMN closing_time TIME DEFAULT '18:00:00',
  ADD COLUMN is_open BOOLEAN DEFAULT true,
  ADD COLUMN rating NUMERIC(3, 2) DEFAULT 0,
  ADD COLUMN total_reviews INTEGER DEFAULT 0,
  ADD COLUMN availability_status TEXT DEFAULT 'open';

-- Create indexes for querying
CREATE INDEX IF NOT EXISTS idx_service_centers_city ON service_centers (city);
CREATE INDEX IF NOT EXISTS idx_service_centers_location ON service_centers (latitude, longitude);
CREATE INDEX IF NOT EXISTS idx_service_centers_owner ON service_centers (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_service_centers_trust ON service_centers (trust_level);
