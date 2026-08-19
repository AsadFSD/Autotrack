-- Migration: Add branch_capacity and maintenance_suggestions tables
-- For Maintenance Counter-Offer Suggestions Feature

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
  UNIQUE(branch_id, capacity_date)
);

CREATE INDEX idx_branch_capacity_date ON branch_capacity (branch_id, capacity_date);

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
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX idx_maintenance_suggestions_vehicle ON maintenance_suggestions (vehicle_id);
CREATE INDEX idx_maintenance_suggestions_branch ON maintenance_suggestions (branch_id);
CREATE INDEX idx_maintenance_suggestions_status ON maintenance_suggestions (status);
CREATE INDEX idx_maintenance_suggestions_datetime ON maintenance_suggestions (suggested_datetime);
