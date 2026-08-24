-- ============================================================================
-- Migration: Email and Notification System
-- Purpose: Create email logging, preferences, and notification enhancements
-- Tables: email_logs, email_preferences
-- Features: Email tracking, user preferences, notification payload
-- ============================================================================

BEGIN;

-- Email logs table for tracking sent emails
CREATE TABLE IF NOT EXISTS email_logs (
  id          UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  recipient   TEXT NOT NULL,
  subject     TEXT NOT NULL,
  template    TEXT,
  status      TEXT NOT NULL DEFAULT 'pending', -- pending, sent, failed
  error_msg   TEXT,
  sent_at     TIMESTAMP WITH TIME ZONE,
  created_at  TIMESTAMP WITH TIME ZONE DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_email_logs_recipient ON email_logs (recipient);
CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs (status);
CREATE INDEX IF NOT EXISTS idx_email_logs_created ON email_logs (created_at DESC);

-- User email preferences table
CREATE TABLE IF NOT EXISTS email_preferences (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  maintenance_reminders BOOLEAN DEFAULT true,
  transfer_notifications BOOLEAN DEFAULT true,
  marketing_emails BOOLEAN DEFAULT false,
  service_updates BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  UNIQUE(user_id)
);

CREATE INDEX IF NOT EXISTS idx_email_preferences_user ON email_preferences (user_id);

-- Add payload column to notifications table
ALTER TABLE notifications
ADD COLUMN IF NOT EXISTS payload JSONB DEFAULT '{}'::jsonb;

-- Update existing NULL payloads to empty object
UPDATE notifications SET payload = '{}'::jsonb WHERE payload IS NULL;

-- Index for notification payload queries
CREATE INDEX IF NOT EXISTS idx_notifications_payload ON notifications USING GIN (payload);

COMMENT ON TABLE email_logs IS 'Tracks all emails sent through the platform';
COMMENT ON TABLE email_preferences IS 'User preferences for email notifications';
COMMENT ON COLUMN notifications.payload IS 'Additional structured data for notifications';

COMMIT;
