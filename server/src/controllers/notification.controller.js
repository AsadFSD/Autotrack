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
    await notificationModel.markAllRead(req.user.id);
    res.json({ ok: true, success: true });
  } catch (err) { next(err); }
}

async function deleteOne(req, res, next) {
  try {
    const success = await notificationModel.deleteNotification(req.params.id, req.user.id);
    res.json({ ok: true, success });
  } catch (err) { next(err); }
}

async function deleteAll(req, res, next) {
  try {
    await notificationModel.deleteAllNotifications(req.user.id);
    res.json({ ok: true, success: true });
  } catch (err) { next(err); }
}

async function unreadCount(req, res, next) {
  try {
    const cnt = await notificationModel.countUnread(req.user.id);
    res.json({ count: cnt });
  } catch (err) { next(err); }
}

async function createAndEmitNotification(userId, type, payload, req, options = {}) {
  let notification = null;
  try {
    const title = payload?.title || type;
    const message = payload?.message || 'You have a new notification';

    try {
      notification = await notificationModel.insertNotification({
        userId,
        type,
        title,
        message,
        payload
      });
    } catch (insertErr) {
      if (insertErr.code === '23514' || (insertErr.message && insertErr.message.includes('notif_type_check'))) {
        console.warn(`[notification] Database check constraint violation for type '${type}'. Using system_alert fallback...`);
        notification = await notificationModel.insertNotification({
          userId,
          type: 'system_alert',
          title,
          message,
          payload: { ...payload, original_type: type }
        }).catch(() => null);
      } else {
        throw insertErr;
      }
    }

    if (!notification) {
      return null;
    }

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

    if (!options.skipEmail) {
      const shouldSendEmail = await emailPreferences.shouldSendEmail(userId, type);
      if (shouldSendEmail) {
        const { rows: userRows } = await pool.query(
          'SELECT email, first_name, last_name FROM users WHERE id = $1',
          [userId]
        );
        
        if (userRows[0]?.email) {
          setImmediate(() => {
            sendNotificationEmail(userId, type, payload, userRows[0])
              .catch(err => console.error(`[notification] Email send error for user ${userId}:`, err.message));
          });
        }
      }
    }

    return notification;
  } catch (err) {
    console.error('Error creating notification:', err);
    return null;
  }
}

async function sendNotificationEmail(userId, type, payload, user) {
  try {
    const scheduler = require('../utils/emailScheduler');
    const templates = require('../utils/emailTemplates');
    const frontendUrl = process.env.FRONTEND_URL;
    const userName = user.first_name && user.last_name 
      ? `${user.first_name} ${user.last_name}` 
      : user.first_name || 'User';

    let subject, html;

    switch (type) {
      case 'maintenance_reminder':
      case 'maintenance_pending':
      case 'maintenance_scheduled':
        subject = payload.title || 'Maintenance Schedule Reminder';
        html = templates.maintenanceReminder ? templates.maintenanceReminder({
          userName,
          vehicleName: payload.data?.vehicle_name || 'Your Vehicle',
          serviceType: payload.data?.service_name || payload.title || 'Maintenance',
          dueDate: payload.data?.due_date || new Date().toISOString(),
          isOverdue: Boolean(payload.data?.is_overdue),
          frontendUrl
        }) : `<p>Dear ${userName},</p><p>${payload.message || 'You have an upcoming or overdue maintenance task.'}</p>`;
        break;

      case 'maintenance_response':
        subject = 'Service Center Response to Your Maintenance Request';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Service Center Response</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'A service center has responded to your maintenance request.'}</p>
            <a href="${frontendUrl}/maintenance" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Details
            </a>
          </div>
        `;
        break;

      case 'payment_successful':
        subject = 'Payment Confirmation & Receipt';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Payment Confirmed</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'Your payment has been successfully authorized and completed.'}</p>
            <a href="${frontendUrl}/payments" style="background-color: #10b981; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Payment Receipt
            </a>
          </div>
        `;
        break;

      case 'emergency_dispatched':
        subject = 'Emergency Mechanic Dispatched';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Emergency Unit On The Way</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'Your emergency dispatch request is active.'}</p>
            <a href="${frontendUrl}/emergency" style="background-color: #ef4444; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              Track Mechanic Live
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
            <a href="${frontendUrl}/vehicles" style="background-color: #007bff; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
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
            <a href="${frontendUrl}/services" style="background-color: #28a745; color: white; padding: 10px 20px; text-decoration: none; border-radius: 5px;">
              View Service Records
            </a>
          </div>
        `;
        break;

      case 'member_assignment':
        subject = 'Team Member Assignment';
        html = `
          <div style="font-family: Arial, sans-serif;">
            <h2>Team Assignment Update</h2>
            <p>Hi ${userName},</p>
            <p>${payload.message || 'You have been assigned to a service center team.'}</p>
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
          </div>
        `;
    }

    await scheduler.sendEmail(userId, type, user.email, subject, html, { notification_type: type });
  } catch (err) {
    console.error('Error sending notification email:', err.message);
  }
}

module.exports = {
  listNotifications,
  markRead,
  markOneRead,
  markAllRead,
  deleteOne,
  deleteAll,
  unreadCount,
  createAndEmitNotification
};
