-- Migration 010: Add operating hours and status fields to service_centers
BEGIN;

ALTER TABLE service_centers
ADD COLUMN IF NOT EXISTS opening_time TIME DEFAULT '08:00:00',
ADD COLUMN IF NOT EXISTS closing_time TIME DEFAULT '18:00:00',
ADD COLUMN IF NOT EXISTS is_open BOOLEAN DEFAULT true;

COMMIT;
