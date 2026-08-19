/**
 * Email Preferences Utility
 * Handles email preference checking and notification type mapping
 */

const { pool } = require('../config/db');

/**
 * Email preference types by role
 * Maps notification type to allowed roles and default settings
 */
const EMAIL_PREF_TYPES = {
  maintenance_reminders: {
    roles: ['OWNER', 'SERVICE', 'SERVICE_CENTER'],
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
    roles: ['SERVICE', 'ADMIN'],
    description: 'Notifications when service is confirmed or completed'
  },
  weekly_reports: {
    roles: ['SERVICE', 'ADMIN', 'OWNER'],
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
  verification_queue: {
    roles: ['SERVICE_CENTER', 'ADMIN'],
    description: 'Notifications about verification requests'
  },
  dispute_escalations: {
    roles: ['ADMIN'],
    description: 'High priority dispute escalations'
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

/**
 * Notification type to email preference type mapping
 */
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
  verification_request: 'verification_queue',
  verification_required: 'verification_queue',
  dispute_created: 'dispute_escalations',
  dispute_alert: 'dispute_escalations',
  new_booking: 'new_booking_alerts',
  anomaly_detected: 'anomaly_alerts',
  nearby_center: 'nearby_suggestions'
};

// Add mappings for service center approval/rejection outcomes
NOTIFICATION_TO_EMAIL_PREF.service_center_approved = 'verification_queue';
NOTIFICATION_TO_EMAIL_PREF.service_center_rejected = 'verification_queue';
NOTIFICATION_TO_EMAIL_PREF.service_center_suspended = 'verification_queue';

/**
 * Get email preferences for a user
 * @param {string} userId - User ID
 * @returns {Promise<Object>} Email preferences object
 */
async function getUserEmailPreferences(userId) {
  try {
    const { rows } = await pool.query(
      'SELECT email_prefs FROM users WHERE id = $1',
      [userId]
    );
    return rows[0]?.email_prefs || {};
  } catch (err) {
    console.error('[emailPreferences] Error fetching preferences:', err.message);
    return {};
  }
}

/**
 * Get user role
 * @param {string} userId - User ID
 * @returns {Promise<string>} User role
 */
async function getUserRole(userId) {
  try {
    const { rows } = await pool.query(
      'SELECT role FROM users WHERE id = $1',
      [userId]
    );
    return rows[0]?.role || 'USER';
  } catch (err) {
    console.error('[emailPreferences] Error fetching user role:', err.message);
    return 'USER';
  }
}

/**
 * Check if a user should receive email for a given notification type
 * @param {string} userId - User ID
 * @param {string} notificationType - Type of notification
 * @returns {Promise<boolean>} Whether email should be sent
 */
async function shouldSendEmail(userId, notificationType) {
  try {
    // Get preference key from notification type
    const prefKey = NOTIFICATION_TO_EMAIL_PREF[notificationType];
    
    if (!prefKey) {
      // If no mapping exists, default to true (send email)
      console.log(`[emailPreferences] No preference mapping for ${notificationType}, defaulting to send`);
      return true;
    }

    // Get user preferences and role
    const [prefs, role] = await Promise.all([
      getUserEmailPreferences(userId),
      getUserRole(userId)
    ]);

    // Check if preference type exists and is valid for this role
    const prefType = EMAIL_PREF_TYPES[prefKey];
    if (!prefType) {
      console.log(`[emailPreferences] Unknown preference type: ${prefKey}`);
      return true;
    }

    // Check if role is allowed
    if (!prefType.roles.includes(role)) {
      console.log(`[emailPreferences] Role ${role} not allowed for preference ${prefKey}`);
      return false;
    }

    // Check if preference is explicitly set to false
    if (prefs[prefKey] === false) {
      console.log(`[emailPreferences] User ${userId} disabled ${prefKey}`);
      return false;
    }

    // Default to true if not explicitly disabled
    return true;
  } catch (err) {
    console.error(`[emailPreferences] Error checking email preference for user ${userId}:`, err.message);
    // Default to true on error to prevent missing notifications
    return true;
  }
}

/**
 * Update user email preferences with validation
 * @param {string} userId - User ID
 * @param {Object} preferences - Preferences to update
 * @param {string} role - User role for validation
 * @returns {Promise<Object>} Updated preferences
 */
async function updateUserEmailPreferences(userId, preferences, role) {
  try {
    // Get allowed preferences for this role
    const allowed = new Set();
    Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
      if (prefType.roles.includes(role)) {
        allowed.add(prefKey);
      }
    });

    // Filter preferences to only allowed ones
    const validPrefs = {};
    Object.keys(preferences).forEach((key) => {
      if (allowed.has(key)) {
        validPrefs[key] = Boolean(preferences[key]);
      }
    });

    // Update in database
    const { rows } = await pool.query(
      `UPDATE users 
       SET email_prefs = email_prefs || $1::jsonb, 
           updated_at = NOW()
       WHERE id = $2
       RETURNING email_prefs`,
      [JSON.stringify(validPrefs), userId]
    );

    return rows[0]?.email_prefs || {};
  } catch (err) {
    console.error('[emailPreferences] Error updating preferences:', err.message);
    throw err;
  }
}

/**
 * Get allowed preferences for a role
 * @param {string} role - User role
 * @returns {Object} Object with preference keys and descriptions
 */
function getAllowedPreferencesForRole(role) {
  const allowed = {};
  Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
    if (prefType.roles.includes(role)) {
      allowed[prefKey] = prefType.description;
    }
  });
  return allowed;
}

/**
 * Initialize default preferences for a new user
 * @param {string} userId - User ID
 * @param {string} role - User role
 * @returns {Promise<Object>} Default preferences
 */
async function initializeDefaultPreferences(userId, role) {
  try {
    // Create default preferences (all enabled for allowed roles)
    const defaults = {};
    Object.entries(EMAIL_PREF_TYPES).forEach(([prefKey, prefType]) => {
      if (prefType.roles.includes(role)) {
        defaults[prefKey] = true; // Default to enabled
      }
    });

    await pool.query(
      `UPDATE users 
       SET email_prefs = $1::jsonb 
       WHERE id = $2`,
      [JSON.stringify(defaults), userId]
    );

    return defaults;
  } catch (err) {
    console.error('[emailPreferences] Error initializing preferences:', err.message);
    throw err;
  }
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
