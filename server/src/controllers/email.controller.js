const { pool }              = require('../config/db');
const scheduler             = require('../utils/emailScheduler');
const templates             = require('../utils/emailTemplates');
const emailPreferences      = require('../utils/emailPreferences');

async function getLogs(req, res, next) {
  try {
    const limit  = Math.min(100, parseInt(req.query.limit  || '20', 10));
    const offset =               parseInt(req.query.offset || '0',  10);
    const userId = req.user.role === 'ADMIN' ? null : req.user.id;
    
    // Ensure email_logs table exists before querying
    try {
      await pool.query(`SELECT 1 FROM email_logs LIMIT 1`);
    } catch (tableErr) {
      // Table doesn't exist, create it
      if (tableErr.message && tableErr.message.includes('does not exist')) {
        await pool.query(`
          CREATE TABLE email_logs (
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
          )
        `);
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_email_logs_user ON email_logs (user_id)`);
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_email_logs_status ON email_logs (status)`);
        await pool.query(`CREATE INDEX IF NOT EXISTS idx_email_logs_type ON email_logs (type)`);
      }
    }
    
    const { rows } = await pool.query(
      `SELECT * FROM email_logs
        ${userId ? 'WHERE user_id=$1' : ''}
        ORDER BY created_at DESC LIMIT ${userId ? '$2' : '$1'} OFFSET ${userId ? '$3' : '$2'}`,
      userId ? [userId, limit, offset] : [limit, offset]
    );
    res.json({ logs: rows, count: rows.length });
  } catch (err) {
    console.error('Email getLogs error:', err.message);
    next(err);
  }
}

async function updatePreferences(req, res, next) {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const updated = await emailPreferences.updateUserEmailPreferences(req.user.id, req.body, role);
    res.json({ 
      email_prefs: updated,
      allowed_preferences: emailPreferences.getAllowedPreferencesForRole(role)
    });
  } catch (err) { next(err); }
}

async function getPreferences(req, res, next) {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const prefs = await emailPreferences.getUserEmailPreferences(req.user.id);
    const allowed = emailPreferences.getAllowedPreferencesForRole(role);
    res.json({ 
      email_prefs: prefs,
      allowed_preferences: allowed 
    });
  } catch (err) { next(err); }
}

async function sendTest(req, res, next) {
  try {
    const { type = 'maintenance_reminder', to } = req.body;
    const recipient = to || req.user.email;
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    let subject, html;

    if (type === 'weekly_report') {
      ({ subject, html } = templates.weeklyReport({
        userName: req.user.name || 'Test User', vehicles: [],
        overdueCount: 2, upcomingCount: 3, totalServices: 5, frontendUrl
      }));
    } else if (type === 'anomaly_alert') {
      ({ subject, html } = templates.anomalyAlert({
        userName: req.user.name, vehicleName: 'Toyota Corolla',
        anomalies: ['HIGH_ENGINE_TEMP', 'LOW_FUEL'], frontendUrl
      }));
    } else {
      ({ subject, html } = templates.maintenanceReminder({
        userName: req.user.name || 'Test User', vehicleName: 'Honda City',
        serviceType: 'Oil Change', dueDate: new Date().toISOString(),
        isOverdue: false, frontendUrl
      }));
    }

    const sent = await scheduler.sendEmail(req.user.id, type, recipient, subject, html, { test: true });
    res.json({ sent, recipient, subject });
  } catch (err) { next(err); }
}

async function triggerReminders(req, res, next) {
  try {
    await scheduler.sendMaintenanceReminders();
    res.json({ ok: true, message: 'Maintenance reminder job triggered' });
  } catch (err) { next(err); }
}

/**
 * Get allowed email preference types for current user's role
 */
async function getAllowedPreferences(req, res, next) {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const allowed = emailPreferences.getAllowedPreferencesForRole(role);
    res.json({ allowed_preferences: allowed });
  } catch (err) { next(err); }
}

/**
 * Get preference information for a specific notification type
 */
async function getPreferenceInfo(req, res, next) {
  try {
    const { notificationType } = req.params;
    const prefKey = emailPreferences.NOTIFICATION_TO_EMAIL_PREF[notificationType];
    
    if (!prefKey) {
      return res.status(404).json({ error: 'Unknown notification type' });
    }

    const prefType = emailPreferences.EMAIL_PREF_TYPES[prefKey];
    if (!prefType) {
      return res.status(404).json({ error: 'Unknown preference type' });
    }

    res.json({
      notification_type: notificationType,
      preference_key: prefKey,
      description: prefType.description,
      allowed_roles: prefType.roles
    });
  } catch (err) { next(err); }
}

module.exports = { getLogs, updatePreferences, getPreferences, sendTest, triggerReminders, getAllowedPreferences, getPreferenceInfo };
