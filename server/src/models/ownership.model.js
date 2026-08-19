const { pool } = require('../config/db');

/**
 * Create ownership history record
 */
async function createOwnershipHistory(historyData) {
  const { vehicle_id, owner_id, transfer_reason, created_by, notes } = historyData;

  const { rows } = await pool.query(
    `INSERT INTO vehicle_ownership_history 
      (vehicle_id, owner_id, start_date, created_by, transfer_reason, notes)
     VALUES ($1, $2, now(), $3, $4, $5)
     RETURNING *`,
    [vehicle_id, owner_id, created_by, transfer_reason, notes]
  );
  return rows[0];
}

/**
 * Close previous ownership record (set end_date)
 */
async function closeOwnershipRecord(vehicleId) {
  const { rows } = await pool.query(
    `UPDATE vehicle_ownership_history 
     SET end_date = now() 
     WHERE vehicle_id = $1 AND end_date IS NULL
     RETURNING *`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Get current ownership for a vehicle
 */
async function getCurrentOwnership(vehicleId) {
  const { rows } = await pool.query(
    `SELECT voh.*, u.first_name, u.last_name, u.email
     FROM vehicle_ownership_history voh
     LEFT JOIN users u ON voh.owner_id = u.id
     WHERE voh.vehicle_id = $1 AND voh.end_date IS NULL
     LIMIT 1`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Get full ownership history for a vehicle
 */
async function getOwnershipHistory(vehicleId, limit = 100, offset = 0) {
  const { rows } = await pool.query(
    `SELECT voh.*, u.first_name, u.last_name, u.email
     FROM vehicle_ownership_history voh
     LEFT JOIN users u ON voh.owner_id = u.id
     WHERE voh.vehicle_id = $1
     ORDER BY voh.start_date DESC
     LIMIT $2 OFFSET $3`,
    [vehicleId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_ownership_history WHERE vehicle_id = $1',
    [vehicleId]
  );

  return { history: rows, total: countRows[0].total };
}

/**
 * Get all vehicles owned by a user (including historical)
 */
async function getVehiclesByOwner(userId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT v.* FROM vehicles v
     INNER JOIN vehicle_ownership_history voh ON v.id = voh.vehicle_id
     WHERE voh.owner_id = $1
     ORDER BY voh.start_date DESC`,
    [userId]
  );
  return rows;
}

/**
 * Verify ownership - check if user owns vehicle at a point in time
 */
async function verifyOwnership(vehicleId, userId, timestamp = null) {
  const checkTime = timestamp || new Date();
  const { rows } = await pool.query(
    `SELECT * FROM vehicle_ownership_history 
     WHERE vehicle_id = $1 
     AND owner_id = $2 
     AND start_date <= $3 
     AND (end_date IS NULL OR end_date > $3)
     LIMIT 1`,
    [vehicleId, userId, checkTime]
  );
  return rows.length > 0;
}

module.exports = {
  createOwnershipHistory,
  closeOwnershipRecord,
  getCurrentOwnership,
  getOwnershipHistory,
  getVehiclesByOwner,
  verifyOwnership
};
