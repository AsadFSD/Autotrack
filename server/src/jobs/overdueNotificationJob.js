const { sendOverdueNotifications } = require('../services/overdueNotificationService');

let running = false;

function startOverdueNotificationJob() {
  if (running) return;
  console.log('[Jobs] Overdue notifications job scheduled (startup check in 10s, then every 6h)');

  setTimeout(() => {
    sendOverdueNotifications()
      .then(count => {
        if (count > 0) {
          console.log(`[overdueNotificationJob] Initial scan sent ${count} overdue notifications.`);
        }
      })
      .catch(err => {
        console.error('[overdueNotificationJob] Initial check error:', err.message);
      });
  }, 10000);

  setInterval(() => {
    sendOverdueNotifications()
      .then(count => {
        if (count > 0) {
          console.log(`[overdueNotificationJob] Scheduled scan sent ${count} overdue notifications.`);
        }
      })
      .catch(err => {
        console.error('[overdueNotificationJob] Scheduled check error:', err.message);
      });
  }, 6 * 60 * 60 * 1000);

  running = true;
}

module.exports = { startOverdueNotificationJob };
