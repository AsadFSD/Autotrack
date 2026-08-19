-- Migration: add approval/assignment columns to maintenance_schedules
-- Run this migration against your database (psql or migration tool).

BEGIN;

ALTER TABLE maintenance_schedules
  ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'PENDING',
  ADD COLUMN IF NOT EXISTS assigned_to UUID REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
  ADD COLUMN IF NOT EXISTS approved_by UUID REFERENCES users(id);

COMMIT;
