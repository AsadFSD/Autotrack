
-- Database Schema with Auto-Creation

-- This is the complete schema that creates the database and all tables
-- To use: psql -U postgres -f schema.sql
-- Or: psql -d autotrack_dev -f schema.sql (if database already exists)


CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- USERS TABLE (refactored)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phone TEXT,
  email_prefs JSONB DEFAULT '{
    "maintenance_reminders": true,
    "service_confirmations": true,
    "weekly_reports": false,
    "anomaly_alerts": true,
    "nearby_suggestions": false
  }',
  dashboard_config JSONB DEFAULT '{
    "visible_widgets": [],
    "widget_order": [],
    "custom_settings": {},
    "last_modified": null
  }',
  role TEXT NOT NULL DEFAULT 'user',
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_users_email ON users (email);
ALTER TABLE users ADD CONSTRAINT IF NOT EXISTS users_role_check CHECK (role IN ('admin', 'owner', 'service_center'));


-- PASSWORD RESETS

CREATE TABLE IF NOT EXISTS password_resets (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_password_resets_user ON password_resets (user_id);


-- SERVICE CENTERS (admin-controlled, top-level entities)

CREATE TABLE IF NOT EXISTS service_centers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  trust_level TEXT DEFAULT 'medium',
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  city TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  services TEXT[],
  opening_time TIME DEFAULT '08:00:00',
  closing_time TIME DEFAULT '18:00:00',
  is_open BOOLEAN DEFAULT true,
  rating NUMERIC(3, 2) DEFAULT 0,
  total_reviews INTEGER DEFAULT 0,
  availability_status TEXT DEFAULT 'available',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_service_centers_status ON service_centers (status);
CREATE INDEX IF NOT EXISTS idx_service_centers_owner ON service_centers (owner_user_id);
CREATE INDEX IF NOT EXISTS idx_service_centers_city ON service_centers (city);
ALTER TABLE service_centers ADD CONSTRAINT IF NOT EXISTS sc_status_check CHECK (status IN ('active', 'suspended', 'under_review'));
ALTER TABLE service_centers ADD CONSTRAINT IF NOT EXISTS sc_trust_check CHECK (trust_level IN ('low', 'medium', 'high'));


-- SERVICE CENTER BRANCHES (multi-city support)

CREATE TABLE IF NOT EXISTS service_center_branches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  city TEXT NOT NULL,
  address TEXT,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  services_supported TEXT[] DEFAULT '{}',
  operating_hours JSONB DEFAULT '{}'::jsonb,
  availability_status TEXT NOT NULL DEFAULT 'open',
  rating NUMERIC(3, 2) DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_branches_sc ON service_center_branches (service_center_id);
CREATE INDEX IF NOT EXISTS idx_branches_city ON service_center_branches (city);
CREATE INDEX IF NOT EXISTS idx_branches_status ON service_center_branches (status);
CREATE INDEX IF NOT EXISTS idx_branches_availability ON service_center_branches (availability_status);
ALTER TABLE service_center_branches ADD CONSTRAINT IF NOT EXISTS scb_status_check CHECK (status IN ('active', 'inactive'));
ALTER TABLE service_center_branches ADD CONSTRAINT IF NOT EXISTS scb_availability_check CHECK (availability_status IN ('open', 'busy', 'closed'));


-- BRANCH CAPACITY (booking slots and availability tracking)

CREATE TABLE IF NOT EXISTS branch_capacity (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  capacity_date DATE NOT NULL,
  date DATE GENERATED ALWAYS AS (capacity_date) STORED,
  status TEXT NOT NULL DEFAULT 'open',
  max_capacity INTEGER NOT NULL DEFAULT 10,
  current_bookings INTEGER NOT NULL DEFAULT 0,
  max_slots INTEGER NOT NULL DEFAULT 10,
  booked_slots INTEGER NOT NULL DEFAULT 0,
  maintenance_capacity INTEGER NOT NULL DEFAULT 0,
  high_demand_capacity INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  CHECK (status IN ('open', 'busy', 'closed')),
  CHECK (max_capacity >= 0),
  CHECK (current_bookings >= 0),
  CHECK (max_slots >= 0),
  CHECK (booked_slots >= 0)
);
CREATE INDEX IF NOT EXISTS idx_branch_capacity_branch ON branch_capacity (branch_id);
CREATE INDEX IF NOT EXISTS idx_branch_capacity_capacity_date ON branch_capacity (branch_id, capacity_date);
CREATE INDEX IF NOT EXISTS idx_branch_capacity_date ON branch_capacity (branch_id, date);
CREATE UNIQUE INDEX idx_branch_capacity_unique ON branch_capacity (branch_id, capacity_date);


-- SERVICE CENTER MEMBERS (staff with roles and accountability)

CREATE TABLE IF NOT EXISTS service_center_members (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'active',
  trust_score NUMERIC(5, 2) DEFAULT 0.0,
  flagged BOOLEAN DEFAULT false,
  joined_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_members_sc ON service_center_members (service_center_id);
CREATE INDEX IF NOT EXISTS idx_members_branch ON service_center_members (branch_id);
CREATE INDEX IF NOT EXISTS idx_members_user ON service_center_members (user_id);
CREATE UNIQUE INDEX idx_members_unique ON service_center_members (service_center_id, user_id);
ALTER TABLE service_center_members ADD CONSTRAINT IF NOT EXISTS scm_role_check CHECK (role IN ('manager', 'technician', 'verifier'));
ALTER TABLE service_center_members ADD CONSTRAINT IF NOT EXISTS scm_status_check CHECK (status IN ('active', 'inactive'));
ALTER TABLE service_center_members ADD CONSTRAINT IF NOT EXISTS scm_trust_score_check CHECK (trust_score >= 0 AND trust_score <= 1);


-- VEHICLES (refactored with ownership model)

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vin TEXT NOT NULL UNIQUE,
  current_owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  make TEXT,
  model TEXT,
  year INTEGER,
  license_plate TEXT,
  engine_type TEXT,
  color TEXT,
  mileage INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  status TEXT NOT NULL DEFAULT 'active',
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_vehicles_vin ON vehicles (vin);
CREATE INDEX IF NOT EXISTS idx_vehicles_owner ON vehicles (current_owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles (status);
ALTER TABLE vehicles ADD CONSTRAINT IF NOT EXISTS vehicle_status_check CHECK (status IN ('active', 'disputed', 'stolen', 'locked'));


-- VEHICLE OWNERSHIP HISTORY (audit trail for all ownership changes)

CREATE TABLE IF NOT EXISTS vehicle_ownership_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  start_date TIMESTAMP WITH TIME ZONE NOT NULL,
  end_date TIMESTAMP WITH TIME ZONE,
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  transfer_id UUID REFERENCES vehicle_transfers(id) ON DELETE SET NULL,
  transfer_reason TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ownership_vehicle ON vehicle_ownership_history (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_ownership_owner ON vehicle_ownership_history (owner_id);
CREATE INDEX IF NOT EXISTS idx_ownership_transfer ON vehicle_ownership_history (transfer_id);
CREATE INDEX IF NOT EXISTS idx_ownership_dates ON vehicle_ownership_history (start_date, end_date);


-- VEHICLE VERIFICATIONS (physical document verification workflow)

CREATE TABLE IF NOT EXISTS vehicle_verifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  requested_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  verified_by_member_id UUID REFERENCES service_center_members(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE SET NULL,
  verification_status TEXT NOT NULL DEFAULT 'pending',
  verification_method TEXT DEFAULT 'physical_docs',
  documents_checked TEXT,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_verification_vehicle ON vehicle_verifications (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_verification_status ON vehicle_verifications (verification_status);
CREATE INDEX IF NOT EXISTS idx_verification_member ON vehicle_verifications (verified_by_member_id);
ALTER TABLE vehicle_verifications ADD CONSTRAINT IF NOT EXISTS vv_status_check CHECK (verification_status IN ('pending', 'approved', 'rejected'));


-- SERVICE RECORDS (work events on vehicles)

CREATE TABLE IF NOT EXISTS service_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  branch_id UUID NOT NULL REFERENCES service_center_branches(id) ON DELETE CASCADE,
  service_type TEXT NOT NULL,
  description TEXT,
  mileage_recorded INTEGER,
  cost NUMERIC(12, 2),
  service_date DATE,
  parts_replaced TEXT,
  technician_notes TEXT,
  invoice_url TEXT,
  is_deleted BOOLEAN NOT NULL DEFAULT false,
  deleted_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_service_vehicle ON service_records (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_service_center ON service_records (service_center_id);
CREATE INDEX IF NOT EXISTS idx_service_branch ON service_records (branch_id);
CREATE INDEX IF NOT EXISTS idx_service_created ON service_records (created_at);
ALTER TABLE service_records ADD CONSTRAINT IF NOT EXISTS sr_service_type_check CHECK (service_type IN ('repair', 'maintenance', 'inspection', 'transfer_support', 'maintenance_reminder_followup'));


-- SERVICE RECORD ASSIGNMENTS (member attribution & credibility)

CREATE TABLE IF NOT EXISTS service_record_assignments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_record_id UUID NOT NULL REFERENCES service_records(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES service_center_members(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  contribution_notes TEXT,
  contribution_weight NUMERIC(3, 2) DEFAULT 1.0,
  credited BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_assignment_record ON service_record_assignments (service_record_id);
CREATE INDEX IF NOT EXISTS idx_assignment_member ON service_record_assignments (member_id);
ALTER TABLE service_record_assignments ADD CONSTRAINT IF NOT EXISTS sra_role_check CHECK (role IN ('lead', 'technician', 'verifier', 'inspector'));


-- VEHICLE TRANSFERS (ownership transfer requests)

CREATE TABLE IF NOT EXISTS vehicle_transfers (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  from_user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  transfer_type TEXT NOT NULL DEFAULT 'registered',
  status TEXT NOT NULL DEFAULT 'pending',
  transfer_reason TEXT,
  recipient_email TEXT,
  recipient_name TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  accepted_at TIMESTAMP WITH TIME ZONE,
  rejected_at TIMESTAMP WITH TIME ZONE
);
CREATE INDEX IF NOT EXISTS idx_transfers_vehicle ON vehicle_transfers (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transfers_from ON vehicle_transfers (from_user_id);
CREATE INDEX IF NOT EXISTS idx_transfers_to ON vehicle_transfers (to_user_id);
CREATE INDEX IF NOT EXISTS idx_transfers_status ON vehicle_transfers (status);
ALTER TABLE vehicle_transfers ADD CONSTRAINT IF NOT EXISTS vt_type_check CHECK (transfer_type IN ('registered', 'unregistered'));
ALTER TABLE vehicle_transfers ADD CONSTRAINT IF NOT EXISTS vt_status_check CHECK (status IN ('pending', 'accepted', 'rejected', 'accepted_and_registered'));


-- VEHICLE TRANSFER LOGS (immutable audit trail)

CREATE TABLE IF NOT EXISTS vehicle_transfer_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  service_center_id UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE SET NULL,
  verified_by_member_id UUID REFERENCES service_center_members(id) ON DELETE SET NULL,
  verification_id UUID REFERENCES vehicle_verifications(id) ON DELETE SET NULL,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_transfer_vehicle ON vehicle_transfer_logs (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transfer_from ON vehicle_transfer_logs (from_user_id);
CREATE INDEX IF NOT EXISTS idx_transfer_to ON vehicle_transfer_logs (to_user_id);
CREATE INDEX IF NOT EXISTS idx_transfer_timestamp ON vehicle_transfer_logs (timestamp);


-- VEHICLE DISPUTES (admin-controlled)

CREATE TABLE IF NOT EXISTS vehicle_disputes (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  raised_by_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  dispute_type TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'open',
  resolved_by_admin_id UUID REFERENCES users(id) ON DELETE SET NULL,
  resolution_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_dispute_vehicle ON vehicle_disputes (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_dispute_status ON vehicle_disputes (status);
ALTER TABLE vehicle_disputes ADD CONSTRAINT IF NOT EXISTS vd_type_check CHECK (dispute_type IN ('ownership', 'fraud', 'incorrect_transfer'));
ALTER TABLE vehicle_disputes ADD CONSTRAINT IF NOT EXISTS vd_status_check CHECK (status IN ('open', 'investigating', 'resolved', 'rejected'));


-- NOTIFICATIONS (maintenance reminders + alerts)

CREATE TABLE IF NOT EXISTS notifications (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT,
  message TEXT NOT NULL,
  payload JSONB DEFAULT '{}'::jsonb,
  scheduled_at TIMESTAMP WITH TIME ZONE,
  status TEXT NOT NULL DEFAULT 'pending',
  read_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notification_user ON notifications (user_id);
CREATE INDEX IF NOT EXISTS idx_notification_vehicle ON notifications (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_notification_status ON notifications (status);
ALTER TABLE notifications ADD CONSTRAINT IF NOT EXISTS notif_type_check CHECK (type IN (
  'maintenance_reminder', 'maintenance_pending', 'maintenance_scheduled', 'maintenance_response',
  'transfer_alert', 'transfer_initiated', 'transfer_completed',
  'service_completed', 'service_assigned', 'weekly_summary', 'system_alert',
  'member_assignment', 'member_flagged', 'trust_score_update', 'capacity_alert',
  'branch_status', 'verification_request', 'dispute_created', 'new_booking',
  'anomaly_detected', 'nearby_center', 'dispute_alert', 'verification_required'
));


-- MAINTENANCE SCHEDULES (dual-criteria reminders)

CREATE TABLE IF NOT EXISTS maintenance_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_type TEXT NOT NULL DEFAULT 'custom',
  description TEXT,
  daily_usage_km INTEGER NOT NULL DEFAULT 0,
  interval_miles INTEGER,
  interval_days INTEGER,
  interval_months INTEGER,
  last_service_date DATE,
  last_service_mileage INTEGER,
  last_performed_mileage INTEGER,
  next_service_date DATE,
  next_service_mileage INTEGER,
  next_due_at DATE,
  next_due_mileage INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  assigned_to UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  assigned_date TIMESTAMP WITH TIME ZONE,
  response_status TEXT DEFAULT 'pending',
  notification_sent BOOLEAN DEFAULT false,
  approved_at TIMESTAMP WITH TIME ZONE,
  approved_by UUID REFERENCES users(id),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_maintenance_user ON maintenance_schedules (user_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_vehicle ON maintenance_schedules (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_to ON maintenance_schedules (assigned_to);
CREATE INDEX IF NOT EXISTS idx_maintenance_status ON maintenance_schedules (status);
CREATE INDEX IF NOT EXISTS idx_maintenance_assigned_date ON maintenance_schedules (assigned_date);
CREATE INDEX IF NOT EXISTS idx_maintenance_next_date ON maintenance_schedules (next_service_date);
CREATE INDEX IF NOT EXISTS idx_maintenance_next_mileage ON maintenance_schedules (next_service_mileage);
ALTER TABLE maintenance_schedules ADD CONSTRAINT IF NOT EXISTS ms_service_type_check CHECK (service_type IN ('oil_change', 'tire_rotation', 'brake_check', 'battery_check', 'air_filter', 'transmission', 'cooling_system', 'custom'));
ALTER TABLE maintenance_schedules ADD CONSTRAINT IF NOT EXISTS ms_status_check CHECK (status IN ('pending', 'approved', 'completed', 'cancelled', 'rejected', 'accepted', 'rescheduled'));
ALTER TABLE maintenance_schedules ADD CONSTRAINT IF NOT EXISTS ms_response_status_check CHECK (response_status IN ('pending', 'accepted', 'rejected', 'completed'));


-- MAINTENANCE SUGGESTIONS (service recommendations with counter-offers)

CREATE TABLE IF NOT EXISTS maintenance_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE SET NULL,
  suggested_date_time TIMESTAMP WITH TIME ZONE,
  reason TEXT,
  estimated_duration_minutes INTEGER DEFAULT 60,
  priority_score NUMERIC(5, 2) DEFAULT 0,
  distance_km NUMERIC(8, 2),
  status TEXT NOT NULL DEFAULT 'pending',
  accepted_at TIMESTAMP WITH TIME ZONE,
  rejected_at TIMESTAMP WITH TIME ZONE,
  user_notes TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_vehicle ON maintenance_suggestions (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_branch ON maintenance_suggestions (branch_id);
CREATE INDEX IF NOT EXISTS idx_maintenance_suggestions_status ON maintenance_suggestions (status);
ALTER TABLE maintenance_suggestions ADD CONSTRAINT IF NOT EXISTS ms_status_check CHECK (status IN ('pending', 'accepted', 'rejected', 'completed'));


-- AUDIT LOGS (system-wide audit trail)

CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id UUID,
  old_values JSONB,
  new_values JSONB,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs (actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_action ON audit_logs (action);
CREATE INDEX IF NOT EXISTS idx_audit_resource ON audit_logs (resource_type, resource_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_logs (created_at);


-- UPLOADS

CREATE TABLE IF NOT EXISTS uploads (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
  filename TEXT NOT NULL,
  url TEXT,
  mime_type TEXT,
  size BIGINT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_uploads_owner ON uploads (owner_id);


-- REFRESH TOKENS

CREATE TABLE IF NOT EXISTS email_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL,
  recipient TEXT NOT NULL,
  subject TEXT,
  status TEXT DEFAULT 'pending',
  error_msg TEXT,
  metadata JSONB DEFAULT '{}',
  sent_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_email_logs_user ON email_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs (status);
CREATE INDEX IF NOT EXISTS idx_email_logs_type ON email_logs (type);

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON refresh_tokens (user_id);


-- CONSTRAINTS & RELATIONSHIPS

-- Branch relationship integrity: enforced at application level
-- (PostgreSQL doesn't support subqueries in CHECK constraints)
-- Application must verify: branch.service_center_id == member.service_center_id


-- PERMISSIONS

-- Grant permissions to autotrack_admin user for all tables and sequences
GRANT USAGE ON SCHEMA public TO autotrack_admin;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO autotrack_admin;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO autotrack_admin;
-- Set default privileges for future tables created in this database
ALTER DEFAULT PRIVILEGES FOR USER postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO autotrack_admin;
ALTER DEFAULT PRIVILEGES FOR USER postgres IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO autotrack_admin;
