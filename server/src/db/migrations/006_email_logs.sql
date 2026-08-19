-- Migration 006: Email logs and user preferences
BEGIN;

CREATE TABLE IF NOT EXISTS email_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
  type        TEXT NOT NULL,   -- maintenance_reminder | service_complete | weekly_report | anomaly_alert | nearby_centers
  recipient   TEXT NOT NULL,
  subject     TEXT,
  status      TEXT DEFAULT 'pending',  -- pending | sent | failed
  error_msg   TEXT,
  metadata    JSONB DEFAULT '{}',
  sent_at     TIMESTAMP WITH TIME ZONE,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_user   ON email_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs (status);
CREATE INDEX IF NOT EXISTS idx_email_logs_type   ON email_logs (type);

-- Email preferences per user
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS email_prefs JSONB DEFAULT '{
    "maintenance_reminders": true,
    "service_confirmations": true,
    "weekly_reports": false,
    "anomaly_alerts": true,
    "nearby_suggestions": false
  }';

COMMIT;
