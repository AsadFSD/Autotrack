-- Migration: Create vehicle_transfers table for simplified ownership transfer system
-- Supports both registered and unregistered recipient transfers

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
  )
);

-- Indexes for faster queries
CREATE INDEX idx_vehicle_transfers_vehicle ON vehicle_transfers (vehicle_id);
CREATE INDEX idx_vehicle_transfers_from_user ON vehicle_transfers (from_user_id);
CREATE INDEX idx_vehicle_transfers_to_user ON vehicle_transfers (to_user_id);
CREATE INDEX idx_vehicle_transfers_status ON vehicle_transfers (status);
CREATE INDEX idx_vehicle_transfers_created ON vehicle_transfers (created_at DESC);
CREATE INDEX idx_vehicle_transfers_recipient_email ON vehicle_transfers (recipient_email);

-- Update existing vehicle_ownership_history to include transfer_id
ALTER TABLE vehicle_ownership_history 
ADD COLUMN IF NOT EXISTS transfer_id UUID REFERENCES vehicle_transfers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_ownership_history_transfer ON vehicle_ownership_history (transfer_id);

-- Update vehicles table to ensure status field exists and has proper values
ALTER TABLE vehicles 
ALTER COLUMN status TYPE TEXT USING status::text,
ADD CONSTRAINT vehicles_status_check CHECK (status IN ('active', 'transferred', 'archived'))
ON CONFLICT DO NOTHING;

-- Add transferred_at timestamp to vehicles
ALTER TABLE vehicles 
ADD COLUMN IF NOT EXISTS transferred_at TIMESTAMP WITH TIME ZONE;

-- Create audit trigger for transfers
CREATE OR REPLACE FUNCTION audit_vehicle_transfer()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, meta, created_at)
  VALUES (
    NEW.from_user_id,
    CASE 
      WHEN NEW.status = 'accepted' THEN 'VEHICLE_TRANSFER_ACCEPTED'
      WHEN NEW.status = 'rejected' THEN 'VEHICLE_TRANSFER_REJECTED'
      WHEN NEW.status = 'pending' THEN 'VEHICLE_TRANSFER_INITIATED'
    END,
    'VEHICLE_TRANSFER',
    NEW.id,
    jsonb_build_object(
      'vehicle_id', NEW.vehicle_id,
      'from_user_id', NEW.from_user_id,
      'to_user_id', NEW.to_user_id,
      'transfer_type', NEW.transfer_type,
      'status', NEW.status
    ),
    now()
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS vehicle_transfer_audit ON vehicle_transfers;
CREATE TRIGGER vehicle_transfer_audit
AFTER INSERT OR UPDATE ON vehicle_transfers
FOR EACH ROW
EXECUTE FUNCTION audit_vehicle_transfer();
