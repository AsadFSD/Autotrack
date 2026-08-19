const { sendOverdueNotifications } = require('../services/overdueNotificationService');
const cron = require('node-cron');

let running = false;
function startOverdueNotificationJob() {
  if (running) return;
  console.log('✅ Overdue notifications scheduled (every 6h)');
  cron.schedule('0 */6 * * *', sendOverdueNotifications);
  running = true;
}
module.exports = { startOverdueNotificationJob };
