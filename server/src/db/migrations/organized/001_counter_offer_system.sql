-- ============================================================================
-- Migration: Counter-Offer System
-- Purpose: Create tables for maintenance counter-offer suggestions feature
-- Tables: branch_capacity, maintenance_suggestions
-- ============================================================================

BEGIN;

-- Branch capacity tracking table
CREATE TABLE IF NOT EXISTS branch_capacity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  capacity_date DATE NOT NULL,
  max_slots INTEGER DEFAULT 10,
  booked_slots INTEGER DEFAULT 0,
  maintenance_capacity INTEGER DEFAULT 5,
  high_demand_capacity INTEGER DEFAULT 3,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(branch_id, capacity_date),
  CHECK (max_slots >= 0),
  CHECK (booked_slots >= 0)
);

-- Index for efficient date-based queries
CREATE INDEX IF NOT EXISTS idx_branch_capacity_date ON branch_capacity (branch_id, capacity_date);

-- Maintenance suggestions for counter-offers
CREATE TABLE IF NOT EXISTS maintenance_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  suggested_datetime TIMESTAMP WITH TIME ZONE NOT NULL,
  reason TEXT,
  estimated_duration_minutes INTEGER DEFAULT 60,
  priority_score NUMERIC(5, 2) DEFAULT 0,
  distance_km NUMERIC(8, 2),
  status TEXT DEFAULT 'pending', -- pending, accepted, rejected, expired
  accepted_at TIMESTAMP WITH TIME ZONE,
  rejected_at TIMESTAMP WITH TIME ZONE,
  user_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CHECK (status IN ('pending', 'accepted', 'rejected', 'expired'))
);

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_vehicle ON maintenance_suggestions (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_branch ON maintenance_suggestions (branch_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_status ON maintenance_suggestions (status);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_datetime ON maintenance_suggestions (suggested_datetime);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_created ON maintenance_suggestions (created_at DESC);

COMMENT ON TABLE branch_capacity IS 'Tracks daily slot capacity for service center branches';
COMMENT ON TABLE maintenance_suggestions IS 'Stores counter-offer suggestions for maintenance scheduling';

COMMIT;
