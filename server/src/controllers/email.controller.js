const emailLogModel         = require('../models/emailLog.model');
const scheduler             = require('../utils/emailScheduler');
const templates             = require('../utils/emailTemplates');
const emailPreferences      = require('../utils/emailPreferences');

async function getLogs(req, res, next) {
  try {
    const limit  = Math.min(100, parseInt(req.query.limit  || '20', 10));
    const offset =               parseInt(req.query.offset || '0',  10);
    const userId = req.user.role === 'ADMIN' ? null : req.user.id;
    
    const rows = await emailLogModel.getLogs({ userId, limit, offset });
    res.json({ logs: rows, count: rows.length });
  } catch (err) { next(err); }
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
    const frontendUrl = process.env.FRONTEND_URL;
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

async function getAllowedPreferences(req, res, next) {
  try {
    const role = String(req.user?.role || '').toUpperCase();
    const allowed = emailPreferences.getAllowedPreferencesForRole(role);
    res.json({ allowed_preferences: allowed });
  } catch (err) { next(err); }
}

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

module.exports = {
  getLogs,
  updatePreferences,
  getPreferences,
  sendTest,
  triggerReminders,
  getAllowedPreferences,
  getPreferenceInfo
};
