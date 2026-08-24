-- ============================================================================
-- Migration: Vehicle Transfer System
-- Purpose: Create vehicle transfer system for registered and unregistered transfers
-- Tables: vehicle_transfers
-- Features: Transfer tracking, audit logging, recipient verification
-- ============================================================================

BEGIN;

-- Create vehicle_transfers table
CREATE TABLE IF NOT EXISTS vehicle_transfers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID REFERENCES users(id) ON DELETE CASCADE, -- NULL for unregistered transfers
  transfer_type TEXT NOT NULL DEFAULT 'registered', -- 'registered' or 'unregistered'
  status TEXT NOT NULL DEFAULT 'pending', -- 'pending', 'accepted', 'accepted_and_registered', 'rejected', 'cancelled'
  transfer_reason TEXT,
  recipient_email TEXT, -- For unregistered transfers
  recipient_name TEXT, -- For unregistered transfers
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  rejected_at TIMESTAMP WITH TIME ZONE,
  CONSTRAINT transfer_has_recipient CHECK (
    (transfer_type = 'registered' AND to_user_id IS NOT NULL) OR
    (transfer_type = 'unregistered' AND recipient_email IS NOT NULL AND recipient_name IS NOT NULL)
  ),
  CONSTRAINT transfer_status_check CHECK (status IN ('pending', 'accepted', 'accepted_and_registered', 'rejected', 'cancelled'))
);

-- Indexes for faster queries
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_vehicle ON vehicle_transfers (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_from_user ON vehicle_transfers (from_user_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_to_user ON vehicle_transfers (to_user_id);
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_status ON vehicle_transfers (status);
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_created ON vehicle_transfers (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_vehicle_transfers_recipient_email ON vehicle_transfers (recipient_email);

-- Add transfer_id to ownership history for tracking
ALTER TABLE vehicle_ownership_history
ADD COLUMN IF NOT EXISTS transfer_id UUID REFERENCES vehicle_transfers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_ownership_history_transfer ON vehicle_ownership_history (transfer_id);

-- Ensure vehicles table has proper status field
ALTER TABLE vehicles
ALTER COLUMN status TYPE TEXT USING status::text;

-- Add transferred_at timestamp to vehicles
ALTER TABLE vehicles
ADD COLUMN IF NOT EXISTS transferred_at TIMESTAMP WITH TIME ZONE;

COMMENT ON TABLE vehicle_transfers IS 'Tracks vehicle transfers between users (registered and unregistered)';
COMMENT ON COLUMN vehicle_transfers.transfer_type IS 'Type of transfer: registered (to existing user) or unregistered (to new user via email)';
COMMENT ON COLUMN vehicle_transfers.status IS 'Transfer status lifecycle';

COMMIT;
