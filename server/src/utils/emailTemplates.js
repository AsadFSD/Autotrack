/**
 * AutoTrack Email Templates
 * Returns HTML strings for each notification type.
 */

const BASE = (title, body) => `
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8"/>
<meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>${title}</title>
<style>
  body{margin:0;padding:0;background:#f0f4f8;font-family:'Segoe UI',Arial,sans-serif;}
  .wrap{max-width:600px;margin:40px auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,.1);}
  .header{background:linear-gradient(135deg,#1e40af,#7c3aed);padding:32px 40px;text-align:center;}
  .header h1{margin:0;color:#fff;font-size:22px;font-weight:700;}
  .header p{margin:8px 0 0;color:rgba(255,255,255,.8);font-size:14px;}
  .body{padding:32px 40px;}
  .body h2{color:#1e40af;font-size:18px;margin:0 0 16px;}
  .body p{color:#475569;line-height:1.65;margin:0 0 16px;}
  .highlight{background:#eff6ff;border-left:4px solid #1e40af;padding:16px;border-radius:0 8px 8px 0;margin:16px 0;}
  .highlight p{margin:0;color:#1e40af;font-weight:600;}
  .btn{display:inline-block;background:linear-gradient(135deg,#1e40af,#7c3aed);color:#fff!important;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:600;font-size:14px;margin:8px 0;}
  .footer{background:#f8fafc;padding:20px 40px;text-align:center;border-top:1px solid #e2e8f0;}
  .footer p{margin:0;color:#94a3b8;font-size:12px;}
  table{width:100%;border-collapse:collapse;}
  td{padding:10px 12px;border-bottom:1px solid #e2e8f0;font-size:14px;color:#475569;}
  th{padding:10px 12px;text-align:left;background:#f8fafc;color:#64748b;font-size:12px;text-transform:uppercase;letter-spacing:.05em;}
</style>
</head>
<body>
<div class="wrap">
  <div class="header">
    <h1>🚗 AutoTrack</h1>
    <p>Vehicle Maintenance Management</p>
  </div>
  <div class="body">${body}</div>
  <div class="footer">
    <p>AutoTrack · Pakistan's Vehicle Maintenance Platform · <a href="#" style="color:#1e40af;">Manage Preferences</a></p>
  </div>
</div>
</body>
</html>`;

function maintenanceReminder({ userName, vehicleName, serviceType, dueDate, dueMileage, isOverdue, frontendUrl }) {
  const statusColor  = isOverdue ? '#dc2626' : '#d97706';
  const statusLabel  = isOverdue ? '⚠️ OVERDUE'    : '🔔 DUE SOON';
  const subject      = isOverdue
    ? `⚠️ Overdue Maintenance: ${serviceType} — ${vehicleName}`
    : `🔔 Maintenance Due: ${serviceType} — ${vehicleName}`;

  const body = `
    <h2>Hi ${userName || 'there'},</h2>
    <p>Your vehicle requires maintenance attention.</p>
    <div class="highlight">
      <p style="color:${statusColor}">${statusLabel}</p>
    </div>
    <table>
      <tr><th>Vehicle</th><td>${vehicleName}</td></tr>
      <tr><th>Service</th><td>${serviceType}</td></tr>
      ${dueDate ? `<tr><th>Due Date</th><td>${new Date(dueDate).toLocaleDateString('en-PK')}</td></tr>` : ''}
      ${dueMileage ? `<tr><th>Due Mileage</th><td>${Number(dueMileage).toLocaleString()} km</td></tr>` : ''}
    </table>
    <br/>
    <p style="text-align:center">
      <a class="btn" href="${frontendUrl || 'http://localhost:5173'}/dashboard/maintenance">View Maintenance</a>
    </p>`;

  return { subject, html: BASE(subject, body) };
}

function serviceComplete({ userName, vehicleName, serviceType, performedDate, cost, centerName, frontendUrl }) {
  const subject = `✅ Service Complete: ${serviceType} — ${vehicleName}`;
  const body = `
    <h2>Service Completed!</h2>
    <p>Hi ${userName || 'there'}, your vehicle service has been recorded.</p>
    <table>
      <tr><th>Vehicle</th><td>${vehicleName}</td></tr>
      <tr><th>Service</th><td>${serviceType}</td></tr>
      <tr><th>Date</th><td>${performedDate ? new Date(performedDate).toLocaleDateString('en-PK') : 'Today'}</td></tr>
      ${cost ? `<tr><th>Cost</th><td>PKR ${Number(cost).toLocaleString()}</td></tr>` : ''}
      ${centerName ? `<tr><th>Center</th><td>${centerName}</td></tr>` : ''}
    </table>
    <br/>
    <p style="text-align:center">
      <a class="btn" href="${frontendUrl || 'http://localhost:5173'}/dashboard/services">View Records</a>
    </p>`;
  return { subject, html: BASE(subject, body) };
}

function weeklyReport({ userName, vehicles, overdueCount, upcomingCount, totalServices, frontendUrl }) {
  const subject = `📊 AutoTrack Weekly Report — ${new Date().toLocaleDateString('en-PK')}`;
  const rows = (vehicles || []).map(v =>
    `<tr><td>${v.make} ${v.model}</td><td>${v.year}</td><td>${(v.mileage||0).toLocaleString()} km</td></tr>`
  ).join('');
  const body = `
    <h2>Weekly Summary for ${userName || 'your fleet'}</h2>
    <div class="highlight"><p>
      🔴 Overdue: <strong>${overdueCount}</strong> &nbsp;|&nbsp;
      🟡 Upcoming: <strong>${upcomingCount}</strong> &nbsp;|&nbsp;
      ✅ Services logged: <strong>${totalServices}</strong>
    </p></div>
    ${rows ? `
    <h3 style="color:#475569;font-size:14px;margin:24px 0 8px;">Your Vehicles</h3>
    <table><tr><th>Vehicle</th><th>Year</th><th>Mileage</th></tr>${rows}</table>` : ''}
    <br/>
    <p style="text-align:center">
      <a class="btn" href="${frontendUrl || 'http://localhost:5173'}/dashboard">Open Dashboard</a>
    </p>`;
  return { subject, html: BASE(subject, body) };
}

function anomalyAlert({ userName, vehicleName, anomalies, frontendUrl }) {
  const subject = `🚨 Vehicle Alert: ${anomalies.join(', ')} — ${vehicleName}`;
  const items = (anomalies || []).map(a =>
    `<li style="margin-bottom:8px;color:#dc2626;font-weight:600;">${a.replace(/_/g,' ')}</li>`
  ).join('');
  const body = `
    <h2>⚠️ Anomaly Detected</h2>
    <p>Hi ${userName || 'there'}, our service integrity checks detected the following issues with <strong>${vehicleName}</strong>:</p>
    <div class="highlight" style="border-left-color:#dc2626;">
      <ul style="margin:0;padding-left:20px;">${items}</ul>
    </div>
    <p>Please visit a service center as soon as possible to have your vehicle inspected.</p>
    <p style="text-align:center">
      <a class="btn" href="${frontendUrl || 'http://localhost:5173'}/dashboard/service-centers">Find Nearby Centers</a>
    </p>`;
  return { subject, html: BASE(subject, body) };
}

function nearbyCenters({ userName, city, centers, frontendUrl }) {
  const subject = `🔧 Service Centers Near You in ${city}`;
  const rows = (centers || []).slice(0, 5).map(c =>
    `<tr><td><strong>${c.name}</strong><br/><span style="color:#94a3b8;font-size:12px;">${c.address||''}</span></td>
     <td>⭐ ${(c.rating||0).toFixed(1)}</td>
     <td>${c.distance_km ? c.distance_km.toFixed(1) + ' km' : ''}</td></tr>`
  ).join('');
  const body = `
    <h2>Hi ${userName || 'there'},</h2>
    <p>Here are top-rated service centers near you in <strong>${city}</strong>:</p>
    <table><tr><th>Center</th><th>Rating</th><th>Distance</th></tr>${rows}</table>
    <br/>
    <p style="text-align:center">
      <a class="btn" href="${frontendUrl || 'http://localhost:5173'}/dashboard/service-centers">View All</a>
    </p>`;
  return { subject, html: BASE(subject, body) };
}

module.exports = { maintenanceReminder, serviceComplete, weeklyReport, anomalyAlert, nearbyCenters };
