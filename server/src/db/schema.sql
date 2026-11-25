CREATE EXTENSION IF NOT EXISTS "uuid-ossp";


-- USERS TABLE (refactored)

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  name TEXT,
  username TEXT UNIQUE,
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
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_role_check;
ALTER TABLE users ADD CONSTRAINT users_role_check CHECK (role IN ('admin', 'owner', 'service_center'));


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
  specialties TEXT[] DEFAULT '{}'::text[],
  services_menu JSONB DEFAULT '[]'::jsonb,
  emergency_dispatch_enabled BOOLEAN DEFAULT true,
  emergency_services JSONB DEFAULT '[]'::jsonb,
  opening_time TIME DEFAULT '08:00:00',
  closing_time TIME DEFAULT '18:00:00',
  is_open BOOLEAN DEFAULT true,
  is_active BOOLEAN DEFAULT true,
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
ALTER TABLE service_centers DROP CONSTRAINT IF EXISTS sc_status_check;
ALTER TABLE service_centers ADD CONSTRAINT sc_status_check CHECK (status IN ('active', 'suspended', 'under_review'));
ALTER TABLE service_centers DROP CONSTRAINT IF EXISTS sc_trust_check;
ALTER TABLE service_centers ADD CONSTRAINT sc_trust_check CHECK (trust_level IN ('low', 'medium', 'high'));


-- SERVICE CENTER BRANCHES (multi-city support)

CREATE TABLE IF NOT EXISTS service_center_branches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  name TEXT,
  city TEXT NOT NULL,
  address TEXT,
  phone TEXT,
  email TEXT,
  latitude NUMERIC(10, 8),
  longitude NUMERIC(11, 8),
  services_supported TEXT[] DEFAULT '{}',
  specialties TEXT[] DEFAULT '{}'::text[],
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
ALTER TABLE service_center_branches DROP CONSTRAINT IF EXISTS scb_status_check;
ALTER TABLE service_center_branches ADD CONSTRAINT scb_status_check CHECK (status IN ('active', 'inactive'));
ALTER TABLE service_center_branches DROP CONSTRAINT IF EXISTS scb_availability_check;
ALTER TABLE service_center_branches ADD CONSTRAINT scb_availability_check CHECK (availability_status IN ('open', 'busy', 'closed'));
ALTER TABLE service_center_branches ADD COLUMN IF NOT EXISTS name TEXT;
ALTER TABLE service_center_branches ADD COLUMN IF NOT EXISTS phone TEXT;
ALTER TABLE service_center_branches ADD COLUMN IF NOT EXISTS email TEXT;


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
CREATE UNIQUE INDEX IF NOT EXISTS idx_branch_capacity_unique ON branch_capacity (branch_id, capacity_date);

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
CREATE UNIQUE INDEX IF NOT EXISTS idx_members_unique ON service_center_members (service_center_id, user_id);
ALTER TABLE service_center_members DROP CONSTRAINT IF EXISTS scm_role_check;
ALTER TABLE service_center_members ADD CONSTRAINT scm_role_check CHECK (role IN ('manager', 'technician', 'verifier'));
ALTER TABLE service_center_members DROP CONSTRAINT IF EXISTS scm_status_check;
ALTER TABLE service_center_members ADD CONSTRAINT scm_status_check CHECK (status IN ('active', 'inactive'));
ALTER TABLE service_center_members DROP CONSTRAINT IF EXISTS scm_trust_score_check;
ALTER TABLE service_center_members ADD CONSTRAINT scm_trust_score_check CHECK (trust_score >= 0 AND trust_score <= 1);


-- VEHICLES (refactored with ownership model)

CREATE TABLE IF NOT EXISTS vehicles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vin TEXT NOT NULL UNIQUE,
  owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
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
CREATE INDEX IF NOT EXISTS idx_vehicles_owner ON vehicles (owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_current_owner ON vehicles (current_owner_id);
CREATE INDEX IF NOT EXISTS idx_vehicles_status ON vehicles (status);
ALTER TABLE vehicles DROP CONSTRAINT IF EXISTS vehicle_status_check;
ALTER TABLE vehicles ADD CONSTRAINT vehicle_status_check CHECK (status IN ('active', 'stolen', 'locked'));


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
ALTER TABLE vehicle_transfers DROP CONSTRAINT IF EXISTS vt_type_check;
ALTER TABLE vehicle_transfers ADD CONSTRAINT vt_type_check CHECK (transfer_type IN ('registered', 'unregistered'));
ALTER TABLE vehicle_transfers DROP CONSTRAINT IF EXISTS vt_status_check;
ALTER TABLE vehicle_transfers ADD CONSTRAINT vt_status_check CHECK (status IN ('pending', 'accepted', 'approved', 'rejected', 'accepted_and_registered', 'cancelled'));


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


-- SERVICE RECORDS (work events on vehicles)

CREATE TABLE IF NOT EXISTS service_records (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_center_id UUID REFERENCES service_centers(id) ON DELETE CASCADE,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE CASCADE,
  performed_by UUID REFERENCES users(id) ON DELETE SET NULL,
  service_type TEXT NOT NULL,
  description TEXT,
  notes TEXT,
  mileage INTEGER,
  mileage_recorded INTEGER,
  cost NUMERIC(12, 2),
  date DATE,
  service_date DATE,
  parts_replaced TEXT,
  technician_notes TEXT,
  technician_name TEXT,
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
ALTER TABLE service_records DROP CONSTRAINT IF EXISTS sr_service_type_check;
ALTER TABLE service_records ADD CONSTRAINT sr_service_type_check CHECK (service_type IN ('repair', 'maintenance', 'inspection', 'transfer_support', 'maintenance_reminder_followup'));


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
ALTER TABLE service_record_assignments DROP CONSTRAINT IF EXISTS sra_role_check;
ALTER TABLE service_record_assignments ADD CONSTRAINT sra_role_check CHECK (role IN ('lead', 'technician', 'verifier', 'inspector'));


-- VEHICLE TRANSFER LOGS (immutable audit trail)

CREATE TABLE IF NOT EXISTS vehicle_transfer_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  from_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  to_user_id UUID NOT NULL REFERENCES users(id) ON DELETE SET NULL,
  service_center_id UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE SET NULL,
  verified_by_member_id UUID REFERENCES service_center_members(id) ON DELETE SET NULL,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT now(),
  notes TEXT
);
CREATE INDEX IF NOT EXISTS idx_transfer_vehicle ON vehicle_transfer_logs (vehicle_id);
CREATE INDEX IF NOT EXISTS idx_transfer_from ON vehicle_transfer_logs (from_user_id);
CREATE INDEX IF NOT EXISTS idx_transfer_to ON vehicle_transfer_logs (to_user_id);
CREATE INDEX IF NOT EXISTS idx_transfer_timestamp ON vehicle_transfer_logs (timestamp);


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
ALTER TABLE notifications DROP CONSTRAINT IF EXISTS notif_type_check;
ALTER TABLE notifications ADD CONSTRAINT notif_type_check CHECK (type IN (
  'maintenance_reminder', 'maintenance_pending', 'maintenance_scheduled', 'maintenance_response',
  'transfer_alert', 'transfer_initiated', 'transfer_completed',
  'service_completed', 'service_assigned', 'weekly_summary', 'system_alert',
  'member_assignment', 'member_flagged', 'trust_score_update', 'capacity_alert',
  'branch_status', 'new_booking',
  'anomaly_detected', 'nearby_center',
  'payment_successful', 'payment_failed', 'payment_refunded', 'payment_pending',
  'emergency_dispatched', 'emergency_step_update', 'emergency_status_update', 'emergency_cancelled',
  'service_center_approved', 'service_center_suspended', 'service_center_rejected', 'service_center_updated'
));


-- MAINTENANCE SCHEDULES (dual-criteria reminders)

CREATE TABLE IF NOT EXISTS maintenance_schedules (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_name TEXT NOT NULL,
  service_type TEXT NOT NULL DEFAULT 'custom',
  description TEXT,
  title TEXT,
  daily_usage_km INTEGER NOT NULL DEFAULT 0,
  interval_miles INTEGER,
  interval_days INTEGER,
  interval_months INTEGER,
  last_service_date DATE,
  last_service_mileage INTEGER,
  last_performed_mileage INTEGER,
  scheduled_date DATE,
  next_service_date DATE,
  next_service_mileage INTEGER,
  next_due_at DATE,
  next_due_mileage INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  assigned_to UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  assigned_date TIMESTAMP WITH TIME ZONE,
  response_status TEXT DEFAULT 'pending',
  notification_sent BOOLEAN DEFAULT false,
  reminder_sent_30d BOOLEAN DEFAULT false,
  reminder_sent_7d BOOLEAN DEFAULT false,
  reminder_sent_due BOOLEAN DEFAULT false,
  reminder_sent_overdue BOOLEAN DEFAULT false,
  last_reminder_sent_at TIMESTAMP WITH TIME ZONE,
  approved_at TIMESTAMP WITH TIME ZONE,
  approved_by UUID REFERENCES users(id),
  is_active BOOLEAN DEFAULT true,
  notes TEXT,
  distance_km NUMERIC(8, 2) DEFAULT 0,
  service_charge NUMERIC(10, 2) DEFAULT 0,
  estimated_cost NUMERIC(10, 2) DEFAULT 0,
  customer_lat NUMERIC(10, 8),
  customer_lng NUMERIC(11, 8),
  charge_breakdown JSONB DEFAULT '{}'::jsonb,
  payment_id UUID,
  payment_status TEXT DEFAULT 'unpaid',
  platform_fee NUMERIC(10, 2) DEFAULT 50,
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
ALTER TABLE maintenance_schedules DROP CONSTRAINT IF EXISTS ms_service_type_check;
ALTER TABLE maintenance_schedules ADD CONSTRAINT ms_service_type_check CHECK (service_type IN ('oil_change', 'tire_rotation', 'brake_check', 'battery_check', 'air_filter', 'transmission', 'cooling_system', 'maintenance', 'inspection', 'repair', 'general_service', 'periodic_service', 'diagnostics', 'custom', 'other') OR service_type IS NOT NULL);
ALTER TABLE maintenance_schedules DROP CONSTRAINT IF EXISTS ms_status_check;
ALTER TABLE maintenance_schedules ADD CONSTRAINT ms_status_check CHECK (status IN ('pending', 'approved', 'completed', 'cancelled', 'rejected', 'accepted', 'rescheduled'));
ALTER TABLE maintenance_schedules DROP CONSTRAINT IF EXISTS ms_response_status_check;
ALTER TABLE maintenance_schedules ADD CONSTRAINT ms_response_status_check CHECK (response_status IN ('pending', 'accepted', 'rejected', 'completed'));
ALTER TABLE maintenance_schedules ADD COLUMN IF NOT EXISTS scheduled_time VARCHAR(20);


-- MAINTENANCE SUGGESTIONS (service recommendations with counter-offers)

CREATE TABLE IF NOT EXISTS maintenance_suggestions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  vehicle_id UUID NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  service_center_id UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  branch_id UUID REFERENCES service_center_branches(id) ON DELETE SET NULL,
  suggested_date_time TIMESTAMP WITH TIME ZONE,
  suggested_datetime TIMESTAMP WITH TIME ZONE,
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
ALTER TABLE maintenance_suggestions DROP CONSTRAINT IF EXISTS msug_status_check;
ALTER TABLE maintenance_suggestions DROP CONSTRAINT IF EXISTS ms_status_check;
ALTER TABLE maintenance_suggestions ADD CONSTRAINT msug_status_check CHECK (status IN ('pending', 'accepted', 'rejected', 'completed'));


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

-- REVIEWS TABLE (service center ratings & feedback)

CREATE TABLE IF NOT EXISTS reviews (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
  owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  service_record_id UUID REFERENCES service_records(id) ON DELETE SET NULL,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_service_record_unique
  ON reviews(service_record_id)
  WHERE service_record_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_reviews_service_center ON reviews (service_center_id);
CREATE INDEX IF NOT EXISTS idx_reviews_owner ON reviews (owner_id);


-- EMAIL LOGS

CREATE TABLE IF NOT EXISTS email_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  type TEXT NOT NULL DEFAULT 'general',
  recipient TEXT,
  recipient_email TEXT,
  recipient_name TEXT,
  template_name TEXT,
  subject TEXT,
  status TEXT DEFAULT 'pending',
  error_msg TEXT,
  error_message TEXT,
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


-- PAYMENTS (JazzCash, EasyPaisa, Card, COD)

CREATE TABLE IF NOT EXISTS payments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  booking_id UUID,
  booking_type TEXT NOT NULL DEFAULT 'maintenance',
  service_center_id UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL,
  base_fee NUMERIC(10, 2) DEFAULT 0,
  distance_charge NUMERIC(10, 2) DEFAULT 0,
  platform_fee NUMERIC(10, 2) DEFAULT 0,
  emergency_surcharge NUMERIC(10, 2) DEFAULT 0,
  service_center_payout NUMERIC(12, 2) DEFAULT 0,
  platform_revenue NUMERIC(12, 2) DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'PKR',
  payment_method TEXT NOT NULL,
  payment_gateway TEXT NOT NULL DEFAULT 'simulated',
  transaction_id TEXT NOT NULL UNIQUE,
  gateway_reference TEXT,
  status TEXT NOT NULL DEFAULT 'completed',
  payer_account TEXT,
  payer_name TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  paid_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_payments_user ON payments (user_id);
CREATE INDEX IF NOT EXISTS idx_payments_booking ON payments (booking_id);
CREATE INDEX IF NOT EXISTS idx_payments_status ON payments (status);
CREATE INDEX IF NOT EXISTS idx_payments_service_center ON payments (service_center_id);
CREATE INDEX IF NOT EXISTS idx_payments_created ON payments (created_at);
CREATE INDEX IF NOT EXISTS idx_payments_tx_id ON payments (transaction_id);


-- EMERGENCY DISPATCHES (Roadside mechanics & live telemetry)

CREATE TABLE IF NOT EXISTS emergency_dispatches (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vehicle_id UUID REFERENCES vehicles(id) ON DELETE SET NULL,
  service_center_id UUID REFERENCES service_centers(id) ON DELETE SET NULL,
  emergency_type TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'dispatched',
  progress_step INTEGER NOT NULL DEFAULT 2,
  customer_lat NUMERIC(10, 8) NOT NULL,
  customer_lng NUMERIC(11, 8) NOT NULL,
  customer_address TEXT,
  customer_phone TEXT,
  mechanic_name TEXT DEFAULT 'Tariq Mahmood',
  mechanic_phone TEXT DEFAULT '+92 301 5558912',
  mechanic_avatar TEXT,
  mechanic_rating NUMERIC(3, 2) DEFAULT 4.90,
  vehicle_number TEXT DEFAULT 'LEA-8492 (Mobile Van)',
  mechanic_lat NUMERIC(10, 8),
  mechanic_lng NUMERIC(11, 8),
  estimated_eta_minutes INTEGER DEFAULT 14,
  distance_km NUMERIC(8, 2) DEFAULT 3.8,
  base_fee NUMERIC(10, 2) DEFAULT 800,
  distance_charge NUMERIC(10, 2) DEFAULT 0,
  emergency_surcharge NUMERIC(10, 2) DEFAULT 400,
  platform_fee NUMERIC(10, 2) DEFAULT 100,
  total_fee NUMERIC(10, 2) DEFAULT 1300,
  payment_id UUID REFERENCES payments(id) ON DELETE SET NULL,
  payment_status TEXT NOT NULL DEFAULT 'paid',
  payment_method TEXT DEFAULT 'jazzcash',
  service_center_name TEXT,
  service_center_address TEXT,
  service_center_phone TEXT,
  total_amount NUMERIC(10, 2),
  telemetry JSONB DEFAULT '{"speed_kmh": 42, "heading": 85, "battery_pct": 98}'::jsonb,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_emergency_user ON emergency_dispatches (user_id);
CREATE INDEX IF NOT EXISTS idx_emergency_status ON emergency_dispatches (status);
CREATE INDEX IF NOT EXISTS idx_emergency_sc ON emergency_dispatches (service_center_id);
CREATE INDEX IF NOT EXISTS idx_emergency_created ON emergency_dispatches (created_at);


-- GEOLOCATION SEARCH FUNCTION

CREATE OR REPLACE FUNCTION nearby_service_centers(
  p_lat DOUBLE PRECISION,
  p_lng DOUBLE PRECISION,
  p_km DOUBLE PRECISION DEFAULT 50
)
RETURNS TABLE (
  id UUID, name TEXT, city TEXT, address TEXT, phone TEXT, email TEXT,
  latitude NUMERIC(10, 8), longitude NUMERIC(11, 8),
  services TEXT[], rating NUMERIC(3, 2), total_reviews INTEGER,
  distance_km DOUBLE PRECISION
) LANGUAGE sql STABLE AS $$
  SELECT
    s.id, s.name, COALESCE(s.city, 'Unknown'), s.address, s.phone, s.email,
    s.latitude, s.longitude, COALESCE(s.services, '{}'), s.rating, s.total_reviews,
    (6371 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(p_lat)) * cos(radians(s.latitude::double precision)) *
        cos(radians(s.longitude::double precision) - radians(p_lng)) +
        sin(radians(p_lat)) * sin(radians(s.latitude::double precision))
      ))
    )) AS distance_km
  FROM service_centers s
  WHERE (s.status = 'active' OR s.is_active = true)
    AND s.latitude IS NOT NULL
    AND s.longitude IS NOT NULL
    AND (6371 * acos(
      LEAST(1.0, GREATEST(-1.0,
        cos(radians(p_lat)) * cos(radians(s.latitude::double precision)) *
        cos(radians(s.longitude::double precision) - radians(p_lng)) +
        sin(radians(p_lat)) * sin(radians(s.latitude::double precision))
      ))
    )) <= p_km
  ORDER BY distance_km ASC
  LIMIT 50;
$$;


-- CONSTRAINTS & RELATIONSHIPS

DO $$
BEGIN
  IF EXISTS (SELECT FROM pg_roles WHERE rolname = 'autotrack_admin') THEN
    GRANT USAGE ON SCHEMA public TO autotrack_admin;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO autotrack_admin;
    GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO autotrack_admin;
    ALTER DEFAULT PRIVILEGES FOR USER postgres IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO autotrack_admin;
    ALTER DEFAULT PRIVILEGES FOR USER postgres IN SCHEMA public GRANT ALL PRIVILEGES ON SEQUENCES TO autotrack_admin;
  END IF;
END
$$;

