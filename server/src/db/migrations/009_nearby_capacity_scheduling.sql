BEGIN;

ALTER TABLE service_center_branches
  ADD COLUMN IF NOT EXISTS operating_hours JSONB DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS services_supported TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS availability_status TEXT NOT NULL DEFAULT 'open',
  ADD COLUMN IF NOT EXISTS rating NUMERIC(3,2) DEFAULT 0;

ALTER TABLE service_center_branches
  DROP CONSTRAINT IF EXISTS scb_availability_check;
ALTER TABLE service_center_branches
  ADD CONSTRAINT scb_availability_check CHECK (availability_status IN ('open', 'busy', 'closed'));

CREATE TABLE IF NOT EXISTS branch_capacity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  max_slots INTEGER NOT NULL DEFAULT 0,
  booked_slots INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'open',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(branch_id, date),
  CHECK (status IN ('open', 'busy', 'closed')),
  CHECK (max_slots >= 0),
  CHECK (booked_slots >= 0)
);

CREATE TABLE IF NOT EXISTS maintenance_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  suggested_date_time TIMESTAMP WITH TIME ZONE NOT NULL,
  reason TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CHECK (status IN ('pending', 'accepted', 'rejected'))
);

CREATE INDEX IF NOT EXISTS idx_branch_capacity_branch_date ON branch_capacity(branch_id, date);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_vehicle ON maintenance_suggestions(vehicle_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_branch ON maintenance_suggestions(branch_id);

COMMIT;
