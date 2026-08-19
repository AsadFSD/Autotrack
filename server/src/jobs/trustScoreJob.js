/**
 * Trust Score Job
 * Scheduled job to recalculate trust scores for all members
 * Runs daily to apply inactivity decay and assignment gap penalties
 */

const trustScoreService = require('../services/trustScoreService');
const cron = require('node-cron');

let running = false;

/**
 * Start the trust score job
 * Runs daily at 2 AM UTC to recalculate trust scores
 */
function startTrustScoreJob() {
  if (running) return;
  console.log('✅ Trust score calculations scheduled (daily at 02:00 UTC)');
  
  // Run at 02:00 UTC every day
  cron.schedule('0 2 * * *', async () => {
    try {
      console.log('[Trust Score Job] Starting daily recalculation...');
      
      const decayCount = await trustScoreService.applyInactivityDecay();
      const gapCount = await trustScoreService.applyAssignmentGapPenalty();
      
      console.log(`[Trust Score Job] Completed: ${decayCount} members with inactivity decay, ${gapCount} members with gap penalty`);
    } catch (err) {
      console.error('[Trust Score Job] Error during execution:', err.message);
    }
  });
  
  running = true;
}

module.exports = { startTrustScoreJob };
