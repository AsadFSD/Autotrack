const { pool } = require('../config/db');

// ============ SERVICE CENTER MEMBERS ============

/**
 * Add member to service center and branch
 */
async function addMember(data) {
  const { service_center_id, branch_id, user_id, role } = data;

  try {
    const { rows } = await pool.query(
      `INSERT INTO service_center_members 
        (service_center_id, branch_id, user_id, role, status, trust_score, joined_at)
       VALUES ($1, $2, $3, $4, 'active', 0.5, now())
       RETURNING *`,
      [service_center_id, branch_id, user_id, role]
    );
    return rows[0];
  } catch (error) {
    if (error.code === '23505') throw new Error('User already member of this service center');
    throw error;
  }
}

/**
 * Get member by ID
 */
async function getMemberById(id) {
  const { rows } = await pool.query(
    `SELECT scm.*, u.first_name, u.last_name, u.email
     FROM service_center_members scm
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE scm.id = $1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Get member by service center and user
 */
async function getMemberByServiceCenterAndUser(serviceCenterId, userId) {
  const { rows } = await pool.query(
    `SELECT scm.*, u.first_name, u.last_name, u.email
     FROM service_center_members scm
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE scm.service_center_id = $1 AND scm.user_id = $2`,
    [serviceCenterId, userId]
  );
  return rows[0] || null;
}

/**
 * List members for service center
 */
async function listMembersForServiceCenter(serviceCenterId, limit = 100, offset = 0) {
  const { rows } = await pool.query(
    `SELECT scm.*, u.first_name, u.last_name, u.email
     FROM service_center_members scm
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE scm.service_center_id = $1
     ORDER BY scm.joined_at DESC
     LIMIT $2 OFFSET $3`,
    [serviceCenterId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_center_members WHERE service_center_id = $1',
    [serviceCenterId]
  );

  return { members: rows, total: countRows[0].total };
}

/**
 * List members for branch
 */
async function listMembersForBranch(branchId, limit = 100, offset = 0) {
  const { rows } = await pool.query(
    `SELECT scm.*, u.first_name, u.last_name, u.email
     FROM service_center_members scm
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE scm.branch_id = $1
     ORDER BY scm.joined_at DESC
     LIMIT $2 OFFSET $3`,
    [branchId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_center_members WHERE branch_id = $1',
    [branchId]
  );

  return { members: rows, total: countRows[0].total };
}

/**
 * Update member
 */
async function updateMember(id, updates) {
  const allowed = ['role', 'status', 'trust_score', 'flagged'];
  const setClauses = [];
  const params = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (allowed.includes(key)) {
      params.push(value);
      setClauses.push(`${key} = $${params.length}`);
    }
  });

  if (setClauses.length === 0) return getMemberById(id);

  params.push(id);
  const { rows } = await pool.query(
    `UPDATE service_center_members SET ${setClauses.join(', ')}, updated_at = now() 
     WHERE id = $${params.length} RETURNING *`,
    params
  );

  return rows[0] || null;
}

/**
 * Deactivate member
 */
async function deactivateMember(id) {
  return updateMember(id, { status: 'inactive' });
}

/**
 * Activate member
 */
async function activateMember(id) {
  return updateMember(id, { status: 'active' });
}

/**
 * Flag member for review
 */
async function flagMember(id) {
  return updateMember(id, { flagged: true });
}

/**
 * Unflag member (remove review flag)
 */
async function unflagMember(id) {
  return updateMember(id, { flagged: false });
}

/**
 * List all flagged members
 */
async function listFlaggedMembers() {
  try {
    const query = `
      SELECT 
        scm.id, scm.service_center_id, scm.user_id, 
        scm.role, scm.status, scm.flagged, scm.trust_score,
        scm.created_at, scm.updated_at,
        u.first_name, u.last_name, u.email,
        sc.name as service_center_name
      FROM service_center_members scm
      LEFT JOIN users u ON scm.user_id = u.id
      LEFT JOIN service_centers sc ON scm.service_center_id = sc.id
      WHERE scm.flagged = true
      ORDER BY scm.updated_at DESC
    `;
    const result = await pool.query(query);
    return result.rows;
  } catch (error) {
    console.error('Error listing flagged members:', error);
    throw error;
  }
}

/**
 * Update member trust score
 */
async function updateTrustScore(id, score) {
  return updateMember(id, { trust_score: Math.min(Math.max(score, 0), 1) });
}

// ============ SERVICE RECORD ASSIGNMENTS ============

/**
 * Assign member to service record
 */
async function assignMemberToServiceRecord(data) {
  const { service_record_id, member_id, role, contribution_notes, contribution_weight } = data;

  const { rows } = await pool.query(
    `INSERT INTO service_record_assignments 
      (service_record_id, member_id, role, contribution_notes, contribution_weight, credited)
     VALUES ($1, $2, $3, $4, $5, true)
     RETURNING *`,
    [service_record_id, member_id, role, contribution_notes, contribution_weight || 1.0]
  );
  return rows[0];
}

/**
 * Get assignments for service record
 */
async function getAssignmentsForServiceRecord(serviceRecordId) {
  const { rows } = await pool.query(
    `SELECT sra.*, u.first_name, u.last_name, scm.role as member_role
     FROM service_record_assignments sra
     INNER JOIN service_center_members scm ON sra.member_id = scm.id
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE sra.service_record_id = $1
     ORDER BY sra.created_at ASC`,
    [serviceRecordId]
  );
  return rows;
}

/**
 * Get assignments for member
 */
async function getAssignmentsForMember(memberId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT sra.*, sr.id as service_record_id, sr.service_type, v.vin, v.make, v.model
     FROM service_record_assignments sra
     INNER JOIN service_records sr ON sra.service_record_id = sr.id
     INNER JOIN vehicles v ON sr.vehicle_id = v.id
     WHERE sra.member_id = $1 AND sra.credited = true
     ORDER BY sra.created_at DESC
     LIMIT $2 OFFSET $3`,
    [memberId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_record_assignments WHERE member_id = $1',
    [memberId]
  );

  return { assignments: rows, total: countRows[0].total };
}

/**
 * Get credited members for a service record
 */
async function getCreditedMembersForServiceRecord(serviceRecordId) {
  const { rows } = await pool.query(
    `SELECT sra.*, u.first_name, u.last_name, scm.role
     FROM service_record_assignments sra
     INNER JOIN service_center_members scm ON sra.member_id = scm.id
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE sra.service_record_id = $1 AND sra.credited = true
     ORDER BY sra.created_at ASC`,
    [serviceRecordId]
  );
  return rows;
}

/**
 * Recalculate member trust score based on:
 * - Verifications approved: +2 each
 * - Service record assignments: +1 each
 * - Disputes linked to their records: -5 each
 * - Clamped to range 0–100
 */
async function recalculateTrustScore(memberId) {
  try {
    // Count verifications approved by this member
    const verificationsResult = await pool.query(
      `SELECT COUNT(*)::int as count FROM vehicle_verifications 
       WHERE verified_by = (SELECT user_id FROM service_center_members WHERE id = $1) 
       AND status = 'approved'`,
      [memberId]
    );
    const verificationCount = verificationsResult.rows[0]?.count || 0;

    // Count service record assignments for this member
    const assignmentsResult = await pool.query(
      `SELECT COUNT(*)::int as count FROM service_record_assignments 
       WHERE member_id = $1 AND credited = true`,
      [memberId]
    );
    const assignmentCount = assignmentsResult.rows[0]?.count || 0;

    // Count disputes linked to service records from this member's assignments
    const disputesResult = await pool.query(
      `SELECT COUNT(DISTINCT d.id)::int as count FROM vehicle_disputes d
       INNER JOIN service_records sr ON d.service_record_id = sr.id
       INNER JOIN service_record_assignments sra ON sr.id = sra.service_record_id
       WHERE sra.member_id = $1 AND sra.credited = true`,
      [memberId]
    );
    const disputeCount = disputesResult.rows[0]?.count || 0;

    // Calculate score: verifications * 2 + assignments * 1 - disputes * 5
    let score = (verificationCount * 2) + (assignmentCount * 1) - (disputeCount * 5);
    
    // Clamp to 0-100 range
    score = Math.max(0, Math.min(100, score));

    // Update the trust_score in database
    const result = await pool.query(
      `UPDATE service_center_members SET trust_score = $1, updated_at = now() 
       WHERE id = $2 RETURNING *`,
      [score, memberId]
    );

    return result.rows[0] || null;
  } catch (error) {
    console.error('Error recalculating trust score:', error);
    throw error;
  }
}

/**
 * Get member productivity metrics
 * Calculates services assigned, completed, average contribution, etc.
 */
async function getMemberProductivityMetrics(memberId) {
  try {
    const memberResult = await pool.query(
      `SELECT scm.*, u.first_name, u.last_name, u.email
       FROM service_center_members scm
       LEFT JOIN users u ON scm.user_id = u.id
       WHERE scm.id = $1`,
      [memberId]
    );
    
    if (!memberResult.rows[0]) {
      throw new Error('Member not found');
    }
    
    const member = memberResult.rows[0];
    
    // Get assignment statistics
    const assignmentStats = await pool.query(`
      SELECT 
        COUNT(*) as total_assignments,
        AVG(sra.contribution_weight) as avg_contribution_weight,
        COUNT(DISTINCT sra.service_record_id) as unique_services
      FROM service_record_assignments sra
      WHERE sra.member_id = $1
    `, [memberId]);
    
    const stats = assignmentStats.rows[0] || {
      total_assignments: 0,
      avg_contribution_weight: 0,
      unique_services: 0
    };
    
    // Get services by type
    const servicesByType = await pool.query(`
      SELECT 
        sr.service_type,
        COUNT(*) as count
      FROM service_record_assignments sra
      JOIN service_records sr ON sra.service_record_id = sr.id
      WHERE sra.member_id = $1
      GROUP BY sr.service_type
      ORDER BY count DESC
    `, [memberId]);
    
    // Get recent assignments (last 10)
    const recentAssignments = await pool.query(`
      SELECT 
        sra.id,
        sra.role,
        sra.contribution_weight,
        sra.created_at,
        sr.service_type,
        sr.description,
        v.make,
        v.model,
        v.vin
      FROM service_record_assignments sra
      JOIN service_records sr ON sra.service_record_id = sr.id
      LEFT JOIN vehicles v ON sr.vehicle_id = v.id
      WHERE sra.member_id = $1
      ORDER BY sra.created_at DESC
      LIMIT 10
    `, [memberId]);
    
    // Calculate efficiency score (0-100)
    // Based on: assignments completed, contribution weight, trust score
    const assignmentCount = parseInt(stats.total_assignments) || 0;
    const avgContribution = parseFloat(stats.avg_contribution_weight) || 0;
    const trustScore = parseFloat(member.trust_score) || 0.5;
    
    // Efficiency = (assignment_count_factor * 30) + (avg_contribution * 40) + (trust_score * 30)
    // assignment_count_factor: 1 for 1-10 assignments, scales up
    const assignmentFactor = Math.min(assignmentCount / 10, 1.0);
    const efficiencyScore = Math.round(
      (assignmentFactor * 30) + (avgContribution * 40) + (trustScore * 30)
    );
    
    return {
      member_id: memberId,
      member_name: `${member.first_name || ''} ${member.last_name || ''}`.trim(),
      email: member.email,
      role: member.role,
      status: member.status,
      trust_score: trustScore,
      trust_score_percentage: (trustScore * 100).toFixed(1),
      joined_at: member.joined_at,
      
      // Metrics
      total_assignments: assignmentCount,
      unique_services: parseInt(stats.unique_services) || 0,
      avg_contribution_weight: parseFloat(stats.avg_contribution_weight || 0).toFixed(2),
      efficiency_score: efficiencyScore,
      
      // Service breakdown
      services_by_type: servicesByType.rows.map(row => ({
        service_type: row.service_type,
        count: row.count
      })),
      
      // Recent assignments
      recent_assignments: recentAssignments.rows.map(row => ({
        assignment_id: row.id,
        role: row.role,
        contribution_weight: row.contribution_weight,
        assigned_at: row.created_at,
        service_type: row.service_type,
        vehicle: row.vin ? `${row.make} ${row.model} (${row.vin})` : null,
        description: row.description
      }))
    };
  } catch (err) {
    console.error('Error getting productivity metrics for member:', err.message);
    throw err;
  }
}

/**
 * Get productivity metrics for all members in a service center
 * Used for comparison and performance dashboard
 */
async function getServiceCenterMemberMetrics(serviceCenterId, limit = 100, offset = 0) {
  try {
    const { rows } = await pool.query(`
      SELECT 
        scm.id,
        scm.user_id,
        u.first_name,
        u.last_name,
        u.email,
        scm.role,
        scm.status,
        scm.trust_score,
        COUNT(DISTINCT sra.service_record_id) as services_assigned,
        AVG(sra.contribution_weight) as avg_contribution,
        COUNT(sra.id) as total_assignments
      FROM service_center_members scm
      LEFT JOIN users u ON scm.user_id = u.id
      LEFT JOIN service_record_assignments sra ON scm.id = sra.member_id
      WHERE scm.service_center_id = $1
      GROUP BY scm.id, scm.user_id, u.first_name, u.last_name, u.email, scm.role, scm.status, scm.trust_score
      ORDER BY total_assignments DESC
      LIMIT $2 OFFSET $3
    `, [serviceCenterId, limit, offset]);
    
    const { rows: countRows } = await pool.query(
      'SELECT COUNT(*)::int as total FROM service_center_members WHERE service_center_id = $1',
      [serviceCenterId]
    );
    
    return {
      metrics: rows.map(row => ({
        member_id: row.id,
        member_name: `${row.first_name || ''} ${row.last_name || ''}`.trim(),
        email: row.email,
        role: row.role,
        status: row.status,
        trust_score: parseFloat(row.trust_score || 0),
        trust_score_percentage: (parseFloat(row.trust_score || 0) * 100).toFixed(1),
        services_assigned: parseInt(row.services_assigned) || 0,
        total_assignments: parseInt(row.total_assignments) || 0,
        avg_contribution: parseFloat(row.avg_contribution || 0).toFixed(2)
      })),
      total: countRows[0].total
    };
  } catch (err) {
    console.error('Error getting service center member metrics:', err.message);
    throw err;
  }
}

module.exports = {
  addMember,
  getMemberById,
  getMemberByServiceCenterAndUser,
  listMembersForServiceCenter,
  listMembersForBranch,
  updateMember,
  deactivateMember,
  activateMember,
  flagMember,
  unflagMember,
  listFlaggedMembers,
  updateTrustScore,
  recalculateTrustScore,
  assignMemberToServiceRecord,
  getAssignmentsForServiceRecord,
  getAssignmentsForMember,
  getCreditedMembersForServiceRecord,
  getMemberProductivityMetrics,
  getServiceCenterMemberMetrics
};
