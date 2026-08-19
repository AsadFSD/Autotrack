const nodemailer = require('nodemailer');
const cron       = require('node-cron');
const { pool }   = require('../config/db');
const templates  = require('./emailTemplates');
const { hasColumn } = require('./schemaCompat');

/* ── Transporter factory ── */
function createTransport() {
  const host = process.env.EMAIL_HOST;
  const user = process.env.EMAIL_USER;
  const pass = process.env.EMAIL_PASS;
  if (!host || !user || !pass) return null;
  return nodemailer.createTransport({
    host,
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: { user, pass },
  });
}

/* ── Log email attempt ── */
async function logEmail(userId, type, recipient, subject, status, errorMsg, metadata) {
  try {
    await pool.query(
      `INSERT INTO email_logs (user_id,type,recipient,subject,status,error_msg,metadata,sent_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [userId, type, recipient, subject, status, errorMsg || null,
       JSON.stringify(metadata || {}), status === 'sent' ? new Date() : null]
    );
  } catch (e) { console.error('[emailScheduler] log error:', e.message); }
}

/* ── Core send function ── */
async function sendEmail(userId, type, recipient, subject, html, metadata) {
  const transport = createTransport();
  if (!transport) {
    console.log(`[Email Scheduler] SMTP not configured. Would send "${subject}" to ${recipient}`);
    await logEmail(userId, type, recipient, subject, 'skipped_no_smtp', null, metadata);
    return false;
  }
  try {
    await transport.sendMail({ from: process.env.EMAIL_USER, to: recipient, subject, html });
    await logEmail(userId, type, recipient, subject, 'sent', null, metadata);
    return true;
  } catch (err) {
    console.error('[Email Scheduler] Send error:', err.message);
    await logEmail(userId, type, recipient, subject, 'failed', err.message, metadata);
    return false;
  }
}

/* ── Daily maintenance reminders (runs at 08:00 PKT every day) ── */
async function sendMaintenanceReminders() {
  console.log('[Email Scheduler] Running daily maintenance reminder job…');
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const ownerCol = (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
    const hasNextServiceDate = await hasColumn('maintenance_schedules', 'next_service_date');
    const hasNextServiceMileage = await hasColumn('maintenance_schedules', 'next_service_mileage');
    const hasDailyUsage = await hasColumn('maintenance_schedules', 'daily_usage_km');
    const dueDateCol = hasNextServiceDate ? 'next_service_date' : 'next_due_at';
    const dueMileageCol = hasNextServiceMileage ? 'next_service_mileage' : 'next_due_mileage';
    const mileageCondition = hasDailyUsage && hasNextServiceMileage
      ? `OR (ms.${dueMileageCol} IS NOT NULL AND ms.${dueMileageCol} <= v.mileage + (COALESCE(ms.daily_usage_km, 0) * 10))`
      : '';

    const { rows: schedules } = await pool.query(`
      SELECT ms.*, v.make, v.model, u.email, COALESCE(u.name, trim(COALESCE(u.first_name,'') || ' ' || COALESCE(u.last_name,''))) AS user_name,
             u.email_prefs->>'maintenance_reminders' AS pref
        FROM maintenance_schedules ms
        JOIN vehicles v ON v.id = ms.vehicle_id
        JOIN users    u ON u.id = v.${ownerCol}
       WHERE ms.is_active = true
         AND (
              (ms.${dueDateCol} IS NOT NULL AND ms.${dueDateCol} <= (now() + interval '7 days'))
              ${mileageCondition}
             )
         AND (u.email_prefs IS NULL OR (u.email_prefs->>'maintenance_reminders')::boolean = true)
    `);

    let sent = 0;
    for (const row of schedules) {
      if (!row.email) continue;
      const dueDate = row.next_service_date || row.next_due_at;
      const dueMileage = row.next_service_mileage || row.next_due_mileage;
      const serviceType = row.service_name || row.service_type || row.title || 'Maintenance';
      const isOverdue = dueDate && new Date(dueDate) < new Date();
      const { subject, html } = templates.maintenanceReminder({
        userName: row.user_name,
        vehicleName: `${row.make} ${row.model}`,
        serviceType,
        dueDate,
        dueMileage,
        isOverdue,
        frontendUrl,
      });
      const ok = await sendEmail(null, 'maintenance_reminder', row.email, subject, html,
        { schedule_id: row.id, vehicle: `${row.make} ${row.model}` });
      if (ok) sent++;
    }
    console.log(`[Email Scheduler] Maintenance reminders sent: ${sent}/${schedules.length}`);
  } catch (err) { console.error('[Email Scheduler] Daily reminders error:', err.message); }
}

/* ── Weekly summary report (runs every Sunday 09:00) ── */
async function sendWeeklyReports() {
  console.log('[Email Scheduler] Running weekly report job…');
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { rows: users } = await pool.query(`
      SELECT u.id, u.email, (u.first_name || ' ' || u.last_name) AS name,
             (u.email_prefs->>'weekly_reports')::boolean AS wants_report
        FROM users u WHERE u.is_active = true
          AND (u.email_prefs->>'weekly_reports')::boolean = true
    `);

    for (const user of users) {
      const { rows: vehicles }  = await pool.query('SELECT * FROM vehicles WHERE owner_id=$1', [user.id]);
      const { rows: svcCount }  = await pool.query(
        `SELECT COUNT(*) FROM service_records sr
           JOIN vehicles v ON v.id=sr.vehicle_id
          WHERE v.owner_id=$1 AND sr.created_at > now() - interval '7 days'`, [user.id]);
      const { rows: overdueR }  = await pool.query(
        `SELECT COUNT(*) FROM maintenance_schedules ms
           JOIN vehicles v ON v.id=ms.vehicle_id
          WHERE v.owner_id=$1 AND ms.is_active=true AND ms.next_due_at < now()`, [user.id]);
      const { rows: upcomingR } = await pool.query(
        `SELECT COUNT(*) FROM maintenance_schedules ms
           JOIN vehicles v ON v.id=ms.vehicle_id
          WHERE v.owner_id=$1 AND ms.is_active=true
            AND ms.next_due_at BETWEEN now() AND now() + interval '7 days'`, [user.id]);

      const { subject, html } = templates.weeklyReport({
        userName: user.name,
        vehicles,
        overdueCount:  parseInt(overdueR[0]?.count || 0),
        upcomingCount: parseInt(upcomingR[0]?.count || 0),
        totalServices: parseInt(svcCount[0]?.count || 0),
        frontendUrl,
      });
      await sendEmail(user.id, 'weekly_report', user.email, subject, html, {});
    }
  } catch (err) { console.error('[Email Scheduler] Weekly report error:', err.message); }
}

/* ── Public API: send a specific email ── */
async function sendServiceCompleteEmail(serviceRecord, vehicle, performer) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { rows: [owner] } = await pool.query(
      "SELECT email, (first_name || ' ' || last_name) AS name, email_prefs->>'service_confirmations' AS pref FROM users WHERE id=$1",
      [vehicle.owner_id]
    );
    if (!owner?.email) return;
    if (owner.pref === 'false') return;
    const { subject, html } = templates.serviceComplete({
      userName:    owner.name,
      vehicleName: `${vehicle.make} ${vehicle.model}`,
      serviceType: serviceRecord.service_type,
      performedDate: serviceRecord.date,
      cost:        serviceRecord.cost,
      centerName:  performer?.name,
      frontendUrl,
    });
    await sendEmail(vehicle.owner_id, 'service_complete', owner.email, subject, html,
      { service_id: serviceRecord.id });
  } catch (err) { console.error('[Email] serviceComplete error:', err.message); }
}

async function sendAnomalyAlert(vehicleId, anomalies) {
  const frontendUrl = process.env.FRONTEND_URL || 'http://localhost:5173';
  try {
    const { rows: [row] } = await pool.query(
      `SELECT u.email, (u.first_name || ' ' || u.last_name) AS name, v.make, v.model,
              u.email_prefs->>'anomaly_alerts' AS pref
         FROM vehicles v JOIN users u ON u.id=v.owner_id WHERE v.id=$1`, [vehicleId]
    );
    if (!row?.email) return;
    if (row.pref === 'false') return;
    const { subject, html } = templates.anomalyAlert({
      userName:    row.name,
      vehicleName: `${row.make} ${row.model}`,
      anomalies,
      frontendUrl,
    });
    await sendEmail(null, 'anomaly_alert', row.email, subject, html,
      { vehicle_id: vehicleId, anomalies });
  } catch (err) { console.error('[Email] anomalyAlert error:', err.message); }
}

/* ── Start all scheduled jobs ── */
function startScheduler() {
  // Daily at 08:00
  cron.schedule('0 8 * * *', sendMaintenanceReminders, { timezone: 'Asia/Karachi' });
  // Weekly Sunday 09:00
  cron.schedule('0 9 * * 0', sendWeeklyReports,        { timezone: 'Asia/Karachi' });
  console.log('[Email Scheduler] Jobs registered (08:00 daily + 09:00 Sunday)');
}

module.exports = {
  startScheduler,
  sendMaintenanceReminders,
  sendWeeklyReports,
  sendServiceCompleteEmail,
  sendAnomalyAlert,
  sendEmail,
};
