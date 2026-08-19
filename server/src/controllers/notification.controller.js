const notificationModel = require('../models/notification.model');
const emailPreferences = require('../utils/emailPreferences');
const { pool } = require('../config/db');

async function listNotifications(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));

    const rawNotifications = await notificationModel.listNotifications(req.user.id, limit);
    const notifications = (rawNotifications || []).map(n => ({
      ...n,
      read: Boolean(n.read_at || n.read || n.status === 'read')
    }));
    const unreadCount = notifications.filter(n => !n.read).length;
    const total = notifications.length;
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: notifications,
      notifications: notifications,
      items: notifications,
      unreadCount,
      count: unreadCount,
      meta: { page, limit, total, totalPages }
    });
  } catch (err) { next(err); }
}

async function markRead(req, res, next) {
  try {
    const { ids } = req.body;
    const updated = await notificationModel.markRead(ids || []);
    res.json({ updated });
  } catch (err) { next(err); }
}

async function markOneRead(req, res, next) {
  try {
    const updated = await notificationModel.markRead([req.params.id]);
    res.json({ updated });
  } catch (err) { next(err); }
}

async function markAllRead(req, res, next) {
  try {
    const { pool } = require('../config/db');
    await pool.query(
      'UPDATE notifications SET read_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE user_id = $1 AND read_at IS NULL',
      [req.user.id]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function deleteOne(req, res, next) {
  try {
    const { pool } = require('../config/db');
    await pool.query(
      'DELETE FROM notifications WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function deleteAll(req, res, next) {
  try {
    const { pool } = require('../config/db');
    await pool.query('DELETE FROM notifications WHERE user_id = $1', [req.user.id]);
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function unreadCount(req, res, next) {
  try {
    const cnt = await notificationModel.countUnread(req.user.id);
    res.json({ count: cnt });
  } catch (err) { next(err); }
}

module.exports = { listNotifications, markRead, markOneRead, markAllRead, deleteOne, deleteAll, unreadCount };

/**
 * Create notification and emit via socket
 * Respects user email preferences for notification type
 * @param {string} userId - Recipient user ID
 * @param {string} type - Notification type
 * @param {Object} payload - Notification payload
 * @param {Object} req - Express request object (for IO and DB access)
 * @param {Object} options - Additional options
 * @param {boolean} options.skipEmail - Skip email sending even if preference allows
 * @returns {Promise<Object>} Created notification
 */
async function createAndEmitNotification(userId, type, payload, req, options = {}) {
  try {
    // Insert notification into database
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, type, title, message, payload)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [userId, type, payload.title || type, payload.message || 'You have a new notification', JSON.stringify(payload)]
    );
    const notification = rows[0];

    // Emit to user via socket if IO is available
    let io = req?.app?.get('io');
    if (!io) {
      try {
        const { getIO } = require('../socket');
        io = getIO();
      } catch {
        io = null;
      }
    }
    if (io) {
      io.to(`user:${userId}`).emit('new_notification', notification);
      io.to(`user:${userId}`).emit('notification', notification);
    }

    // Check if we should send email for this notification type
    if (!options.skipEmail) {
      const shouldSendEmail = await emailPreferences.shouldSendEmail(userId, type);
      if (shouldSendEmail) {
        // Trigger async email sending without blocking notification
        // Get user email for sending
        const { rows: userRows } = await pool.query(
          'SELECT email, first_name, last_name FROM users WHERE id = $1',
          [userId]
        );
        
        if (userRows[0]?.email) {
          // Queue email sending (async, non-blocking)
          setImmediate(() => {
            sendNotificationEmail(userId, type, payload, userRows[0], req)
              .catch(err => console.error(`[notification] Email send error for user ${userId}:`, err.message));
          });
        }
      }
    }

    return notification;
  } catch (err) {
    console.error('[notification] Error creating notification:', err.message);
    throw err;
  }
}

/**
 * Send notification email based on type
 * @param {string} userId - User ID
 * @param {string} type - Notification type
 * @param {Object} payload - Notification payload
 * @param {Object} user - User object with email, first_name, last_name
 * @param {Object} req - Express request object
 */
async function sendNotificationEmail(userId, type, payload, user, req) {
  try {
    const scheduler = require('../utils/emailScheduler');
    const templates = require('../utils/emailTemplates');
    const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
    const userName = user.first_name && user.last_name 
      ? `${user.first_name} ${user.last_name}` 
      : user.first_name || 'User';

    let subject, html;

    switch (type) {
      case 'maintenance_pending':
      case 'maintenance_scheduled':
        subject = 'Maintenance Schedule Reminder';
        html = templates.maintenanceReminder({
          userName,
          vehicleName: payload.data?.vehicle_name || 'Your Vehicle',
          serviceType: payload.data?.service_name || 'Maintenance',
          dueDate: payload.data?.due_date || new Date().toISOString(),
          isOverdue: false,
          frontendUrl
        });
        break;

      case 'maintenance_response':
        subject = 'Service Center Response to Your Maintenance Request';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Service Center Response</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'A service center has responded to your maintenance request.'}</p>
            <a href="${frontendUrl}/dashboard/maintenance" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Details
            </a>
          </div>
        `;
        break;

      case 'transfer_initiated':
      case 'transfer_completed':
        subject = type === 'transfer_initiated' ? 'Vehicle Transfer Initiated' : 'Vehicle Transfer Completed';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>${subject}</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'A vehicle ownership transfer has been ' + (type === 'transfer_completed' ? 'completed' : 'initiated')}.</p>
            <a href="${frontendUrl}/dashboard/vehicles" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Vehicles
            </a>
          </div>
        `;
        break;

      case 'service_completed':
        subject = 'Service Completed';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Your Service is Complete</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'Your service has been completed.'}</p>
            <a href="${frontendUrl}/dashboard/services" style="background-color: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Service Records
            </a>
          </div>
        `;
        break;

      case 'member_assignment':
      case 'trust_score_update':
        subject = 'Member Activity Update';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Team Update</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'There has been an update to team member activity.'}</p>
            <a href="${frontendUrl}/dashboard/admin" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Details
            </a>
          </div>
        `;
        break;

      case 'system_alert':
        subject = 'System Alert';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>System Alert</h2>
            <p>Hi ${userName},</p>
            <p><strong>${payload.message || 'A system alert requires your attention.'}</strong></p>
            <a href="${frontendUrl}/dashboard" style="background-color: #dc3545; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View System Status
            </a>
          </div>
        `;
        break;

      default:
        subject = payload.title || 'Notification';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>${subject}</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'You have a new notification.'}</p>
            <a href="${frontendUrl}/dashboard" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Details
            </a>
          </div>
        `;
    }

    // Send email
    await scheduler.sendEmail(userId, type, user.email, subject, html, { notification_type: type });
  } catch (err) {
    console.error(`[notification] Error sending notification email:`, err.message);
    // Don't throw - we don't want to break notification if email fails
  }
}

module.exports.createAndEmitNotification = createAndEmitNotification;
