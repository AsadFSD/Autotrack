const { pool } = require('../config/db');
const { sendEmail } = require('../utils/email');

async function getOverdueWithOwners() {
  const query = `
    SELECT ms.id, ms.title, ms.next_due_at, ms.assigned_to,
           v.id AS vehicle_id, v.make, v.model, v.license_plate,
           u_owner.id AS owner_id, u_owner.email AS owner_email, u_owner.name AS owner_name,
           u_service.email AS service_email, u_service.name AS service_name
    FROM maintenance_schedules ms
    JOIN vehicles v ON v.id = ms.vehicle_id
    JOIN users u_owner ON u_owner.id = v.owner_id
    LEFT JOIN users u_service ON u_service.id = ms.assigned_to
    WHERE ms.is_active = true
      AND ms.next_due_at < NOW()
      AND ms.status != 'COMPLETED'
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
  const overdue = await getOverdueWithOwners();
  for (const item of overdue) {
    const vehicleDesc = `${item.make} ${item.model} (${item.license_plate || item.vehicle_id})`;
    const subject = `⏰ Overdue Maintenance: ${item.title}`;
    const text = `Dear ${item.owner_name},\n\nThe maintenance task "${item.title}" for ${vehicleDesc} was due on ${item.next_due_at}. Please schedule service soon.\n\nThank you.`;
    const html = `<p>Dear ${item.owner_name},</p><p>The maintenance task <strong>${item.title}</strong> for ${vehicleDesc} was due on ${new Date(item.next_due_at).toLocaleDateString()}. Please schedule service soon.</p>`;
    await sendEmail(item.owner_email, subject, text, html);
    if (item.service_email) {
      await sendEmail(item.service_email, subject, text, html);
    }
    await markNotificationSent(item.id);
  }
}

module.exports = { sendOverdueNotifications };
