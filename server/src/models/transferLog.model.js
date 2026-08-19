const { pool } = require('../config/db');

/**
 * Create transfer log (immutable audit trail)
 */
async function createTransferLog(data) {
  const {
    vehicle_id,
    from_user_id,
    to_user_id,
    service_center_id,
    branch_id,
    verified_by_member_id,
    verification_id,
    notes
  } = data;

  const { rows } = await pool.query(
    `INSERT INTO vehicle_transfer_logs 
      (vehicle_id, from_user_id, to_user_id, service_center_id, branch_id, verified_by_member_id, verification_id, notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [vehicle_id, from_user_id, to_user_id, service_center_id, branch_id, verified_by_member_id, verification_id, notes]
  );
  return rows[0];
}

/**
 * Get transfer log by ID
 */
async function getTransferLogById(id) {
  const { rows } = await pool.query(
    `SELECT vtl.*, v.vin, v.make, v.model, 
            from_user.name as from_first,
            to_user.name as to_first,
            verifier.name as verifier_first
     FROM vehicle_transfer_logs vtl
     INNER JOIN vehicles v ON vtl.vehicle_id = v.id
     LEFT JOIN users from_user ON vtl.from_user_id = from_user.id
     LEFT JOIN users to_user ON vtl.to_user_id = to_user.id
     LEFT JOIN service_center_members scm ON vtl.verified_by_member_id = scm.id
     LEFT JOIN users verifier ON scm.user_id = verifier.id
     WHERE vtl.id = $1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Get transfer history for vehicle
 */
async function getTransferHistoryForVehicle(vehicleId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT vtl.*, v.vin,
            from_user.name as from_first,
            to_user.name as to_first
     FROM vehicle_transfer_logs vtl
     INNER JOIN vehicles v ON vtl.vehicle_id = v.id
     LEFT JOIN users from_user ON vtl.from_user_id = from_user.id
     LEFT JOIN users to_user ON vtl.to_user_id = to_user.id
     WHERE vtl.vehicle_id = $1
     ORDER BY vtl.timestamp DESC
     LIMIT $2 OFFSET $3`,
    [vehicleId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_transfer_logs WHERE vehicle_id = $1',
    [vehicleId]
  );

  return { transfers: rows, total: countRows[0].total };
}

/**
 * Get transfer history for user (incoming/outgoing)
 */
async function getTransferHistoryForUser(userId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT vtl.*, v.vin, v.make, v.model,
            from_user.name as from_first,
            to_user.name as to_first
     FROM vehicle_transfer_logs vtl
     INNER JOIN vehicles v ON vtl.vehicle_id = v.id
     LEFT JOIN users from_user ON vtl.from_user_id = from_user.id
     LEFT JOIN users to_user ON vtl.to_user_id = to_user.id
     WHERE vtl.from_user_id = $1 OR vtl.to_user_id = $1
     ORDER BY vtl.timestamp DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_transfer_logs WHERE from_user_id = $1 OR to_user_id = $1',
    [userId]
  );

  return { transfers: rows, total: countRows[0].total };
}

/**
 * Get transfers by service center
 */
async function getTransfersByServiceCenter(serviceCenterId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT vtl.*, v.vin, v.make, v.model
     FROM vehicle_transfer_logs vtl
     INNER JOIN vehicles v ON vtl.vehicle_id = v.id
     WHERE vtl.service_center_id = $1
     ORDER BY vtl.timestamp DESC
     LIMIT $2 OFFSET $3`,
    [serviceCenterId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_transfer_logs WHERE service_center_id = $1',
    [serviceCenterId]
  );

  return { transfers: rows, total: countRows[0].total };
}

module.exports = {
  createTransferLog,
  getTransferLogById,
  getTransferHistoryForVehicle,
  getTransferHistoryForUser,
  getTransfersByServiceCenter
};
