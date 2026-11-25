const { pool } = require('../config/db');
const { sendEmail } = require('../utils/email');
const { createAndEmitNotification } = require('../controllers/notification.controller');

async function getOverdueWithOwners() {
  const query = `
    SELECT ms.id, ms.title, ms.next_due_at, ms.next_service_date, ms.service_type, ms.assigned_to,
           v.id AS vehicle_id, v.make, v.model, v.license_plate,
           COALESCE(u_owner.id, v.owner_id, v.current_owner_id, ms.user_id) AS owner_id,
           u_owner.email AS owner_email,
           TRIM(CONCAT(COALESCE(u_owner.first_name, ''), ' ', COALESCE(u_owner.last_name, ''))) AS owner_name,
           u_service.email AS service_email,
           TRIM(CONCAT(COALESCE(u_service.first_name, ''), ' ', COALESCE(u_service.last_name, ''))) AS service_name
    FROM maintenance_schedules ms
    JOIN vehicles v ON v.id = ms.vehicle_id
    LEFT JOIN users u_owner ON (u_owner.id = v.owner_id OR u_owner.id = v.current_owner_id OR u_owner.id = ms.user_id)
    LEFT JOIN users u_service ON u_service.id = ms.assigned_to
    WHERE ms.is_active = true
      AND (
        (ms.next_due_at IS NOT NULL AND ms.next_due_at < NOW())
        OR (ms.next_service_date IS NOT NULL AND ms.next_service_date < CURRENT_DATE)
        OR (ms.next_service_mileage IS NOT NULL AND v.mileage >= ms.next_service_mileage)
      )
      AND LOWER(COALESCE(ms.status, '')) NOT IN ('completed', 'cancelled')
      AND (ms.notification_sent IS NULL OR ms.notification_sent = false)
  `;
  const { rows } = await pool.query(query);
  return rows;
}

async function markNotificationSent(scheduleId) {
  await pool.query(
    `UPDATE maintenance_schedules SET notification_sent = true WHERE id = $1`,
    [scheduleId]
  );
}

async function sendOverdueNotifications() {
  try {
    const overdue = await getOverdueWithOwners();
    if (!overdue || overdue.length === 0) return 0;

    let processedCount = 0;
    for (const item of overdue) {
      const vehicleDesc = `${item.make || ''} ${item.model || ''} (${item.license_plate || 'Vehicle'})`.trim();
      const taskTitle = item.title || item.service_type || 'Scheduled Service';
      const dueDate = item.next_due_at || item.next_service_date || new Date().toISOString();
      const subject = `Overdue Maintenance: ${taskTitle}`;
      const text = `Dear ${item.owner_name || 'Vehicle Owner'},\n\nThe maintenance task "${taskTitle}" for ${vehicleDesc} was due on ${dueDate}. Please schedule or complete service soon.\n\nThank you.`;
      const html = `<p>Dear ${item.owner_name || 'Vehicle Owner'},</p><p>The maintenance task <strong>${taskTitle}</strong> for <strong>${vehicleDesc}</strong> is currently overdue (due: ${dueDate}). Please schedule or complete service soon.</p>`;

      if (item.owner_id) {
        try {
          await createAndEmitNotification(
            item.owner_id,
            'maintenance_reminder',
            {
              title: `Overdue Maintenance: ${taskTitle}`,
              message: `Your vehicle (${vehicleDesc}) has an overdue maintenance task "${taskTitle}". Please review your schedule.`,
              data: {
                schedule_id: item.id,
                vehicle_id: item.vehicle_id,
                vehicle_name: vehicleDesc,
                service_name: taskTitle,
                due_date: dueDate,
                is_overdue: true
              }
            },
            null,
            { skipEmail: false }
          );
        } catch (notifErr) {
          console.warn(`[overdueNotificationService] In-app notification error for owner ${item.owner_id}:`, notifErr.message);
        }
      }

      if (item.owner_email) {
        try {
          await sendEmail(item.owner_email, subject, text, html);
        } catch (emailErr) {
          console.warn(`[overdueNotificationService] Email delivery warning for ${item.owner_email}:`, emailErr.message);
        }
      }

      if (item.assigned_to) {
        try {
          await createAndEmitNotification(
            item.assigned_to,
            'maintenance_reminder',
            {
              title: `Overdue Assigned Task: ${taskTitle}`,
              message: `Assigned task "${taskTitle}" for vehicle ${vehicleDesc} is overdue.`,
              data: {
                schedule_id: item.id,
                vehicle_id: item.vehicle_id,
                vehicle_name: vehicleDesc,
                service_name: taskTitle,
                due_date: dueDate,
                is_overdue: true
              }
            }
          );
        } catch (scNotifErr) {
          console.warn(`[overdueNotificationService] In-app notification error for assignee ${item.assigned_to}:`, scNotifErr.message);
        }

        if (item.service_email) {
          try {
            await sendEmail(item.service_email, subject, text, html);
          } catch (scEmailErr) {
            console.warn(`[overdueNotificationService] Email delivery warning for service ${item.service_email}:`, scEmailErr.message);
          }
        }
      }

      await markNotificationSent(item.id);
      processedCount++;
    }

    return processedCount;
  } catch (err) {
    console.error('[overdueNotificationService] Fatal error in sendOverdueNotifications:', err);
    throw err;
  }
}

module.exports = {
  getOverdueWithOwners,
  sendOverdueNotifications,
  markNotificationSent
};
