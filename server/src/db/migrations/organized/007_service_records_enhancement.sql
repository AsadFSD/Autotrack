-- ============================================================================
-- Migration: Service Records Enhancement
-- Purpose: Add comprehensive fields for service record tracking
-- Features: Cost tracking, parts, warranty, attachments
-- ============================================================================

BEGIN;

-- Add missing columns to service_records table
ALTER TABLE service_records
ADD COLUMN IF NOT EXISTS service_cost NUMERIC(10, 2),
ADD COLUMN IF NOT EXISTS parts_used JSONB DEFAULT '[]'::jsonb,
ADD COLUMN IF NOT EXISTS warranty_months INTEGER,
ADD COLUMN IF NOT EXISTS warranty_miles INTEGER,
ADD COLUMN IF NOT EXISTS next_service_date DATE,
ADD COLUMN IF NOT EXISTS next_service_mileage INTEGER,
ADD COLUMN IF NOT EXISTS technician_notes TEXT,
ADD COLUMN IF NOT EXISTS customer_approved BOOLEAN DEFAULT false,
ADD COLUMN IF NOT EXISTS approved_at TIMESTAMP WITH TIME ZONE,
ADD COLUMN IF NOT EXISTS completion_photos TEXT[],
ADD COLUMN IF NOT EXISTS invoice_url TEXT,
ADD COLUMN IF NOT EXISTS odometer_reading INTEGER;

-- Indexes for efficient querying
CREATE INDEX IF NOT EXISTS idx_service_records_cost ON service_records (service_cost);
CREATE INDEX IF NOT EXISTS idx_service_records_next_date ON service_records (next_service_date);
CREATE INDEX IF NOT EXISTS idx_service_records_warranty ON service_records (warranty_months, warranty_miles);

-- Add constraints
ALTER TABLE service_records
DROP CONSTRAINT IF EXISTS sr_service_type_check;

ALTER TABLE service_records
ADD CONSTRAINT sr_service_type_check 
CHECK (service_type IN ('maintenance', 'repair', 'inspection', 'modification', 'other'));

COMMENT ON COLUMN service_records.service_cost IS 'Total cost of the service in dollars';
COMMENT ON COLUMN service_records.parts_used IS 'JSON array of parts used with quantities and costs';
COMMENT ON COLUMN service_records.warranty_months IS 'Warranty period in months';
COMMENT ON COLUMN service_records.warranty_miles IS 'Warranty mileage limit';

COMMIT;
