-- Migration: Add status and assigned_to columns to maintenance_schedules table
-- Date: 2026-05-22
-- Purpose: Enable maintenance schedule status tracking and service center assignment

-- Add columns to maintenance_schedules table
ALTER TABLE maintenance_schedules 
ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES service_centers(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS assigned_date TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS response_status TEXT DEFAULT 'pending';

-- Add constraints
ALTER TABLE maintenance_schedules 
ADD CONSTRAINT IF NOT EXISTS ms_status_check CHECK (status IN ('pending', 'approved', 'completed', 'cancelled', 'rejected'));

ALTER TABLE maintenance_schedules
ADD CONSTRAINT IF NOT EXISTS ms_response_status_check CHECK (response_status IN ('pending', 'accepted', 'rejected', 'completed'));

-- Add indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_to ON maintenance_schedules (assigned_to);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_schedules (status);
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_date ON maintenance_schedules (assigned_date);

-- Comment on the new columns
COMMENT ON COLUMN maintenance_schedules.status IS 'Schedule status: pending (awaiting service center assignment), approved (assigned), completed (service done), cancelled, rejected';
COMMENT ON COLUMN maintenance_schedules.assigned_to IS 'Service center this schedule is assigned to';
COMMENT ON COLUMN maintenance_schedules.assigned_date IS 'When the schedule was assigned to a service center';
COMMENT ON COLUMN maintenance_schedules.response_status IS 'Service center response to the maintenance request';
