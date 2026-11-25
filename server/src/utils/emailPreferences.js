const { pool } = require('../config/db');

const EMAIL_PREF_TYPES = {
  maintenance_reminders: {
    roles: ['OWNER', 'SERVICE_CENTER'],
    description: 'Notifications about scheduled maintenance reminders'
  },
  maintenance_responses: {
    roles: ['OWNER'],
    description: 'Notifications when service center responds to maintenance requests'
  },
  transfer_notifications: {
    roles: ['OWNER'],
    description: 'Notifications about vehicle ownership transfers'
  },
  service_confirmations: {
    roles: ['SERVICE_CENTER', 'ADMIN'],
    description: 'Notifications when service is confirmed or completed'
  },
  weekly_reports: {
    roles: ['SERVICE_CENTER', 'ADMIN', 'OWNER'],
    description: 'Weekly summary reports'
  },
  system_alerts: {
    roles: ['ADMIN'],
    description: 'Critical system alerts and warnings'
  },
  member_performance: {
    roles: ['SERVICE_CENTER', 'ADMIN'],
    description: 'Notifications about member performance metrics'
  },
  branch_updates: {
    roles: ['SERVICE_CENTER'],
    description: 'Updates about branch capacity and status'
  },
  new_booking_alerts: {
    roles: ['SERVICE_CENTER'],
    description: 'Alerts for new service bookings and requests'
  },
  anomaly_alerts: {
    roles: ['OWNER'],
    description: 'Vehicle anomaly and health alerts'
  },
  nearby_suggestions: {
    roles: ['OWNER'],
    description: 'Nearby service center suggestions'
  }
};

const NOTIFICATION_TO_EMAIL_PREF = {
  maintenance_reminder: 'maintenance_reminders',
  maintenance_pending: 'maintenance_reminders',
  maintenance_response: 'maintenance_responses',
  maintenance_scheduled: 'maintenance_reminders',
  transfer_alert: 'transfer_notifications',
  transfer_initiated: 'transfer_notifications',
  transfer_completed: 'transfer_notifications',
  service_completed: 'service_confirmations',
  service_assigned: 'service_confirmations',
  weekly_summary: 'weekly_reports',
  system_alert: 'system_alerts',
  member_assignment: 'member_performance',
  member_flagged: 'member_performance',
  trust_score_update: 'member_performance',
  capacity_alert: 'branch_updates',
  branch_status: 'branch_updates',
  new_booking: 'new_booking_alerts',
  anomaly_detected: 'anomaly_alerts',
  nearby_center: 'nearby_suggestions'
};

NOTIFICATION_TO_EMAIL_PREF.service_center_approved = 'system_alerts';
NOTIFICATION_TO_EMAIL_PREF.service_center_rejected = 'system_alerts';
NOTIFICATION_TO_EMAIL_PREF.service_center_suspended = 'system_alerts';

async function getUserEmailPreferences(userId) {
  try {
    const { rows } = await pool.query(
      'SELECT email_prefs FROM users WHERE id = $1',
      [userId]
    );
    return rows[0]?.email_prefs || {};
  } catch {
    return {};
  }
}

async function getUserRole(userId) {
  try {
    const { rows } = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );
    return rows[0]?.role || 'USER';
  } catch {
    return 'USER';
  }
}

async function shouldSendEmail(userId, notificationType) {
  try {
    
    const prefKey = NOTIFICATION_TO_EMAIL_PREF[notificationType];
    
    if (!prefKey) {
      
      console.log(`[emailPreferences] No preference mapping for ${notificationType}, defaulting to send`);
      return true;
    }

    const [prefs, role] = await Promise.all([
      getUserEmailPreferences(userId),
      getUserRole(userId)
    ]);

    const prefType = EMAIL_PREF_TYPES[prefKey];
    if (!prefType) {
      console.log(`[emailPreferences] Unknown preference type: ${prefKey}`);
      return true;
    }

    if (!prefType.roles.includes(role)) {
      console.log(`[emailPreferences] Role ${role} not allowed for preference ${prefKey}`);
      return false;
    }

    if (prefs[prefKey] === false) {
      console.log(`[emailPreferences] User ${userId} disabled ${prefKey}`);
      return false;
    }

    return true;
  } catch (err) {
    console.error(`[emailPreferences] Error checking email preferences for user ${userId}:`, err.message);
    return true;
  }
}

async function updateUserEmailPreferences(userId, preferences, role) {
  try {
    
    const allowed = new Set();
    Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
      if (prefType.roles.includes(role)) {
        allowed.add(prefKey);
      }
    });

    const validPrefs = {};
    Object.keys(preferences).forEach((key) => {
      if (allowed.has(key)) {
        validPrefs[key] = Boolean(preferences[key]);
      }
    });

    const { rows } = await pool.query(
      `UPDATE users 
       SET email_prefs = COALESCE(email_prefs, '{}'::jsonb) || $1::jsonb, 
           updated_at = NOW()
       WHERE id = $2
       RETURNING email_prefs`,
      [JSON.stringify(validPrefs), userId]
    );

    return rows[0]?.email_prefs || {};
  } catch (err) { if (err) undefined; }
}

function getAllowedPreferencesForRole(role) {
  const allowed = {};
  Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
    if (prefType.roles.includes(role)) {
      allowed[prefKey] = prefType.description;
    }
  });
  return allowed;
}

async function initializeDefaultPreferences(userId, role) {
  try {
    
    const defaults = {};
    Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
      if (prefType.roles.includes(role)) {
        defaults[prefKey] = true; 
      }
    });

    await pool.query(
      `UPDATE users 
       SET email_prefs = $1::jsonb 
       WHERE id = $2`,
      [JSON.stringify(defaults), userId]
    );

    return defaults;
  } catch (err) { if (err) undefined; }
}

module.exports = {
  EMAIL_PREF_TYPES,
  NOTIFICATION_TO_EMAIL_PREF,
  getUserEmailPreferences,
  getUserRole,
  shouldSendEmail,
  updateUserEmailPreferences,
  getAllowedPreferencesForRole,
  initializeDefaultPreferences
};
