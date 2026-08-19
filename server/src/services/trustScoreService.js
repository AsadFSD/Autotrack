/**
 * Trust Score Service
 * Handles automatic trust score calculations and updates for service center members
 * 
 * Trust Score Ranges:
 * 0-34: Low (Red) - Member under review or needs improvement
 * 35-69: Medium (Yellow) - Member performing adequately
 * 70-100: High (Green) - Trusted member with good performance
 */

const { pool } = require('../config/db');
const memberModel = require('../models/member.model');

/**
 * Increment trust score on service record assignment
 * Called when a member is assigned to a service record
 * Increment: +1 (0.01 on 0-1 scale, +0.01 → 1%)
 */
async function incrementOnAssignment(memberId) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    const currentScore = member.trust_score || 0;
    const newScore = Math.min(currentScore + 0.01, 1.0); // Cap at 1.0
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    console.log(`[Trust Score] Member ${memberId}: +0.01 for service assignment (${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%)`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error incrementing on assignment for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Increment trust score on service completion
 * Called when a member completes a service
 * Increment: +0.5 (0.005 on 0-1 scale)
 */
async function incrementOnCompletion(memberId) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    const currentScore = member.trust_score || 0;
    const newScore = Math.min(currentScore + 0.005, 1.0); // Cap at 1.0
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    console.log(`[Trust Score] Member ${memberId}: +0.005 for service completion (${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%)`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error incrementing on completion for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Update trust score based on customer rating
 * Called when a customer provides a rating for a service
 * Positive rating (4-5 stars): +0.02 (+2%)
 * Neutral rating (3 stars): no change
 * Negative rating (1-2 stars): -0.02 (-2%)
 */
async function updateOnRating(memberId, ratingScore) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    let scoreChange = 0;
    let ratingCategory = 'neutral';
    
    if (ratingScore >= 4) {
      scoreChange = 0.02; // +2%
      ratingCategory = 'positive';
    } else if (ratingScore <= 2) {
      scoreChange = -0.02; // -2%
      ratingCategory = 'negative';
    }
    
    if (scoreChange === 0) {
      console.log(`[Trust Score] Member ${memberId}: neutral rating (no change)`);
      return member.trust_score;
    }
    
    const currentScore = member.trust_score || 0;
    const newScore = Math.min(Math.max(currentScore + scoreChange, 0), 1.0); // Clamp between 0-1
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    const sign = scoreChange > 0 ? '+' : '';
    console.log(`[Trust Score] Member ${memberId}: ${sign}${scoreChange} for ${ratingCategory} rating (${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%)`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error updating on rating for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Apply penalty when member is flagged
 * Called when a member is flagged for review
 * Penalty: -0.05 (-5%)
 */
async function penaltyOnFlag(memberId, reason = 'Manual flag') {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    const currentScore = member.trust_score || 0;
    const newScore = Math.max(currentScore - 0.05, 0); // Minimum 0
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    console.log(`[Trust Score] Member ${memberId}: -0.05 for flag (${reason}). Score: ${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error applying penalty on flag for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Apply bonus when member is unflagged
 * Called when a member's flag is removed
 * Bonus: +0.03 (+3%) as reward for resolving issues
 */
async function bonusOnUnflag(memberId) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    const currentScore = member.trust_score || 0;
    const newScore = Math.min(currentScore + 0.03, 1.0); // Cap at 1.0
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    console.log(`[Trust Score] Member ${memberId}: +0.03 for unflag. Score: ${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error applying bonus on unflag for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Recalculate trust score based on verification decision
 * Called when a vehicle verification is approved or rejected
 * Approved: +0.01 (+1%)
 * Rejected: -0.03 (-3%)
 */
async function recalculateOnVerification(memberId, verified = true) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    const scoreChange = verified ? 0.01 : -0.03;
    const currentScore = member.trust_score || 0;
    const newScore = Math.min(Math.max(currentScore + scoreChange, 0), 1.0); // Clamp 0-1
    
    await memberModel.updateTrustScore(memberId, newScore);
    
    const action = verified ? 'verification approved' : 'verification rejected';
    const sign = scoreChange > 0 ? '+' : '';
    console.log(`[Trust Score] Member ${memberId}: ${sign}${scoreChange} for ${action}. Score: ${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%`);
    return newScore;
  } catch (err) {
    console.error(`[Trust Score] Error recalculating on verification for member ${memberId}:`, err.message);
    throw err;
  }
}

/**
 * Calculate trust score decay for inactive members
 * Members with no assignments in the last 30 days lose 0.001 per day (0.1% per day)
 * This is called as a scheduled job daily
 */
async function applyInactivityDecay() {
  try {
    const { rows: inactiveMembers } = await pool.query(`
      SELECT scm.id, scm.trust_score, 
             EXTRACT(DAY FROM NOW() - MAX(COALESCE(sra.created_at, scm.updated_at))) as days_inactive
      FROM service_center_members scm
      LEFT JOIN service_record_assignments sra ON scm.id = sra.member_id
      WHERE scm.status = 'active'
      GROUP BY scm.id, scm.trust_score
      HAVING EXTRACT(DAY FROM NOW() - MAX(COALESCE(sra.created_at, scm.updated_at))) >= 30
      ORDER BY days_inactive DESC
    `);
    
    let decayCount = 0;
    for (const member of inactiveMembers) {
      try {
        const decayDays = Math.floor(member.days_inactive) - 30; // Days beyond 30-day threshold
        const decayAmount = (decayDays * 0.001); // 0.1% per day
        const currentScore = member.trust_score || 0;
        const newScore = Math.max(currentScore - decayAmount, 0); // Minimum 0
        
        await memberModel.updateTrustScore(member.id, newScore);
        decayCount++;
        
        console.log(`[Trust Score] Member ${member.id}: -${decayAmount.toFixed(4)} decay for ${Math.floor(member.days_inactive)}-day inactivity. Score: ${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%`);
      } catch (memberErr) {
        console.error(`[Trust Score] Error applying decay to member ${member.id}:`, memberErr.message);
      }
    }
    
    console.log(`[Trust Score] Inactivity decay completed: ${decayCount} members affected`);
    return decayCount;
  } catch (err) {
    console.error('[Trust Score] Error applying inactivity decay:', err.message);
    throw err;
  }
}

/**
 * Penalty for assignment gaps
 * If a member hasn't been assigned for more than 60 days, apply small penalty
 * Penalty: -0.001 per day beyond 60-day threshold
 */
async function applyAssignmentGapPenalty() {
  try {
    const { rows: memberGaps } = await pool.query(`
      SELECT scm.id, scm.trust_score,
             EXTRACT(DAY FROM NOW() - MAX(sra.created_at)) as days_since_assignment
      FROM service_center_members scm
      LEFT JOIN service_record_assignments sra ON scm.id = sra.member_id
      WHERE scm.status = 'active'
      GROUP BY scm.id, scm.trust_score
      HAVING MAX(sra.created_at) IS NOT NULL 
             AND EXTRACT(DAY FROM NOW() - MAX(sra.created_at)) > 60
      ORDER BY days_since_assignment DESC
    `);
    
    let penaltyCount = 0;
    for (const member of memberGaps) {
      try {
        const gapDays = Math.floor(member.days_since_assignment) - 60;
        const penaltyAmount = (gapDays * 0.001); // 0.1% penalty per day beyond 60
        const currentScore = member.trust_score || 0;
        const newScore = Math.max(currentScore - penaltyAmount, 0);
        
        await memberModel.updateTrustScore(member.id, newScore);
        penaltyCount++;
        
        console.log(`[Trust Score] Member ${member.id}: -${penaltyAmount.toFixed(4)} gap penalty (${Math.floor(member.days_since_assignment)} days). Score: ${(currentScore * 100).toFixed(1)}% → ${(newScore * 100).toFixed(1)}%`);
      } catch (memberErr) {
        console.error(`[Trust Score] Error applying gap penalty to member ${member.id}:`, memberErr.message);
      }
    }
    
    console.log(`[Trust Score] Assignment gap penalty completed: ${penaltyCount} members affected`);
    return penaltyCount;
  } catch (err) {
    console.error('[Trust Score] Error applying assignment gap penalty:', err.message);
    throw err;
  }
}

/**
 * Get trust score breakdown for a member (for display)
 * Returns detailed information about how the trust score was calculated
 */
async function getTrustScoreBreakdown(memberId) {
  try {
    const member = await memberModel.getMemberById(memberId);
    if (!member) throw new Error('Member not found');
    
    // Count assignments
    const { rows: assignmentData } = await pool.query(`
      SELECT COUNT(*) as total_assignments,
             COUNT(CASE WHEN sra.created_at > NOW() - INTERVAL '30 days' THEN 1 END) as assignments_30d,
             COUNT(CASE WHEN sra.created_at > NOW() - INTERVAL '90 days' THEN 1 END) as assignments_90d
      FROM service_record_assignments sra
      WHERE sra.member_id = $1
    `, [memberId]);
    
    // Get recent activities
    const { rows: recentActivity } = await pool.query(`
      SELECT 'assignment' as type, sra.created_at, sr.service_type as detail
      FROM service_record_assignments sra
      JOIN service_records sr ON sra.service_record_id = sr.id
      WHERE sra.member_id = $1
      ORDER BY sra.created_at DESC
      LIMIT 10
    `, [memberId]);
    
    const currentScore = member.trust_score || 0;
    const scorePercentage = (currentScore * 100).toFixed(1);
    
    // Determine score category
    let category = 'Low';
    let categoryColor = 'Red';
    if (scorePercentage >= 70) {
      category = 'High';
      categoryColor = 'Green';
    } else if (scorePercentage >= 35) {
      category = 'Medium';
      categoryColor = 'Yellow';
    }
    
    return {
      member_id: memberId,
      trust_score: currentScore,
      trust_score_percentage: scorePercentage,
      category,
      category_color: categoryColor,
      flagged: member.flagged,
      status: member.status,
      joined_at: member.joined_at,
      total_assignments: assignmentData[0].total_assignments,
      assignments_30d: assignmentData[0].assignments_30d,
      assignments_90d: assignmentData[0].assignments_90d,
      recent_activity: recentActivity.map(activity => ({
        type: activity.type,
        timestamp: activity.created_at,
        detail: activity.detail
      }))
    };
  } catch (err) {
    console.error(`[Trust Score] Error getting breakdown for member ${memberId}:`, err.message);
    throw err;
  }
}

module.exports = {
  incrementOnAssignment,
  incrementOnCompletion,
  updateOnRating,
  penaltyOnFlag,
  bonusOnUnflag,
  recalculateOnVerification,
  applyInactivityDecay,
  applyAssignmentGapPenalty,
  getTrustScoreBreakdown
};
