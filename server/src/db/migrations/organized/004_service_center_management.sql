-- ============================================================================
-- Migration: Service Center Management
-- Purpose: Create and enhance service center tables and relationships
-- Tables: service_centers, service_center_branches, service_center_members
-- Features: Geolocation, branches, member management, operating hours
-- ============================================================================

BEGIN;

-- Service centers main table
CREATE TABLE IF NOT EXISTS service_centers (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name            TEXT NOT NULL,
  description     TEXT,
  logo_url        TEXT,
  cover_image_url TEXT,
  specialties     TEXT[],
  owner_user_id   UUID REFERENCES users(id) ON DELETE SET NULL,
  trust_level     INTEGER DEFAULT 1,
  rating          NUMERIC(3,2) DEFAULT 0,
  created_at      TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at      TIMESTAMP WITH TIME ZONE DEFAULT now()
);

-- Add location columns to service_centers
ALTER TABLE service_centers
ADD COLUMN IF NOT EXISTS location_lat NUMERIC(10, 8),
ADD COLUMN IF NOT EXISTS location_lng NUMERIC(11, 8),
ADD COLUMN IF NOT EXISTS address TEXT,
ADD COLUMN IF NOT EXISTS city TEXT,
ADD COLUMN IF NOT EXISTS state TEXT,
ADD COLUMN IF NOT EXISTS country TEXT DEFAULT 'USA',
ADD COLUMN IF NOT EXISTS postal_code TEXT,
ADD COLUMN IF NOT EXISTS phone TEXT,
ADD COLUMN IF NOT EXISTS email TEXT,
ADD COLUMN IF NOT EXISTS website TEXT,
ADD COLUMN IF NOT EXISTS opening_time TIME DEFAULT '08:00:00',
ADD COLUMN IF NOT EXISTS closing_time TIME DEFAULT '18:00:00',
ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}'::jsonb;

-- Service center branches table
CREATE TABLE IF NOT EXISTS service_center_branches (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id   UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  name                TEXT NOT NULL,
  address             TEXT,
  city                TEXT,
  state               TEXT,
  country             TEXT DEFAULT 'USA',
  postal_code         TEXT,
  location_lat        NUMERIC(10, 8),
  location_lng        NUMERIC(11, 8),
  phone               TEXT,
  email               TEXT,
  operating_hours     JSONB DEFAULT '{}'::jsonb,
  services_supported  TEXT[] DEFAULT '{}',
  availability_status TEXT NOT NULL DEFAULT 'open',
  rating              NUMERIC(3,2) DEFAULT 0,
  created_at          TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at          TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CONSTRAINT scb_availability_check CHECK (availability_status IN ('open', 'busy', 'closed'))
);

-- Service center members table
CREATE TABLE IF NOT EXISTS service_center_members (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  user_id           UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role              TEXT NOT NULL DEFAULT 'member',
  joined_at         TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(service_center_id, user_id),
  CONSTRAINT scm_role_check CHECK (role IN ('owner', 'admin', 'manager', 'service', 'member'))
);

-- Indexes for service_centers
CREATE INDEX IF NOT EXISTS idx_service_centers_owner ON service_centers (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_service_centers_location ON service_centers (location_lat, location_lng);
CREATE INDEX IF NOT EXISTS idx_service_centers_city ON service_centers (city);
CREATE INDEX IF NOT EXISTS idx_service_centers_rating ON service_centers (rating DESC);

-- Indexes for service_center_branches
CREATE INDEX IF NOT EXISTS idx_branches_center ON service_center_branches (service_center_id);
CREATE INDEX IF NOT EXISTS idx_branches_location ON service_center_branches (location_lat, location_lng);
CREATE INDEX IF NOT EXISTS idx_branches_city ON service_center_branches (city);
CREATE INDEX IF NOT EXISTS idx_branches_availability ON service_center_branches (availability_status);

-- Indexes for service_center_members
CREATE INDEX IF NOT EXISTS idx_members_center ON service_center_members (service_center_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON service_center_members (user_id);

COMMENT ON TABLE service_centers IS 'Main service center entities';
COMMENT ON TABLE service_center_branches IS 'Individual branch locations for service centers';
COMMENT ON TABLE service_center_members IS 'Users associated with service centers and their roles';

COMMIT;
