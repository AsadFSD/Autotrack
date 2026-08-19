const { pool } = require('../config/db');

/**
 * Create a verification request
 */
async function createVerification(verificationData) {
  const { vehicle_id, requested_by_user_id, branch_id } = verificationData;

  const { rows } = await pool.query(
    `INSERT INTO vehicle_verifications 
      (vehicle_id, requested_by_user_id, branch_id, verification_status, verification_method)
     VALUES ($1, $2, $3, 'pending', 'physical_docs')
     RETURNING *`,
    [vehicle_id, requested_by_user_id, branch_id]
  );
  return rows[0];
}

/**
 * Get verification by ID
 */
async function getVerificationById(id) {
  const { rows } = await pool.query(
    `SELECT vv.*, m.user_id, u.name, scm.role
     FROM vehicle_verifications vv
     LEFT JOIN service_center_members m ON vv.verified_by_member_id = m.id
     LEFT JOIN users u ON m.user_id = u.id
     LEFT JOIN service_center_members scm ON vv.verified_by_member_id = scm.id
     WHERE vv.id = $1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Get latest verification for a vehicle
 */
async function getLatestVerification(vehicleId) {
  const { rows } = await pool.query(
    `SELECT vv.*, m.user_id, u.name
     FROM vehicle_verifications vv
     LEFT JOIN service_center_members m ON vv.verified_by_member_id = m.id
     LEFT JOIN users u ON m.user_id = u.id
     WHERE vv.vehicle_id = $1
     ORDER BY vv.created_at DESC
     LIMIT 1`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Get verification history for a vehicle
 */
async function getVerificationHistory(vehicleId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT vv.*, u.name, scm.role
     FROM vehicle_verifications vv
     LEFT JOIN service_center_members scm ON vv.verified_by_member_id = scm.id
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE vv.vehicle_id = $1
     ORDER BY vv.created_at DESC
     LIMIT $2 OFFSET $3`,
    [vehicleId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_verifications WHERE vehicle_id = $1',
    [vehicleId]
  );

  return { verifications: rows, total: countRows[0].total };
}

/**
 * Approve verification (by member)
 */
async function approveVerification(verificationId, memberId, notes) {
  const { rows } = await pool.query(
    `UPDATE vehicle_verifications 
     SET verification_status = 'approved', verified_by_member_id = $2, notes = $3, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [verificationId, memberId, notes]
  );
  return rows[0] || null;
}

/**
 * Reject verification (by member)
 */
async function rejectVerification(verificationId, memberId, notes) {
  const { rows } = await pool.query(
    `UPDATE vehicle_verifications 
     SET verification_status = 'rejected', verified_by_member_id = $2, notes = $3, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [verificationId, memberId, notes]
  );
  return rows[0] || null;
}

/**
 * Get pending verifications for a branch
 */
async function getPendingVerificationsForBranch(branchId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT vv.*, v.vin, v.make, v.model, u.name, u.email
     FROM vehicle_verifications vv
     INNER JOIN vehicles v ON vv.vehicle_id = v.id
     INNER JOIN users u ON vv.requested_by_user_id = u.id
     WHERE vv.branch_id = $1 AND vv.verification_status = 'pending'
     ORDER BY vv.created_at ASC
     LIMIT $2 OFFSET $3`,
    [branchId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_verifications WHERE branch_id = $1 AND verification_status = $2',
    [branchId, 'pending']
  );

  return { verifications: rows, total: countRows[0].total };
}

/**
 * Check if vehicle has approved verification
 */
async function hasApprovedVerification(vehicleId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM vehicle_verifications 
     WHERE vehicle_id = $1 AND verification_status = 'approved'
     LIMIT 1`,
    [vehicleId]
  );
  return rows.length > 0;
}

module.exports = {
  createVerification,
  getVerificationById,
  getLatestVerification,
  getVerificationHistory,
  approveVerification,
  rejectVerification,
  getPendingVerificationsForBranch,
  hasApprovedVerification
};
