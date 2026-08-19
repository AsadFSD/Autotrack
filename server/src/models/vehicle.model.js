const { pool } = require('../config/db');
const { hasColumn } = require('../utils/schemaCompat');

async function ownerColumn() {
  return (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
}

/**
 * Create a new vehicle (admin/service center only)
 * VIN must be unique
 */
async function createVehicle(vehicleData) {
  const { vin, make, model, year, license_plate, engine_type, mileage, owner_id } = vehicleData;

  try {
    const ownerCol = await ownerColumn();
    
    // If owner_id is provided (admin/service creating for specific user), use it
    // Otherwise, this shouldn't happen as owner must be specified
    const finalOwnerId = owner_id;
    
    if (!finalOwnerId) {
      throw new Error('Owner ID is required');
    }
    
    const { rows } = await pool.query(
      `INSERT INTO vehicles 
        (vin, make, model, year, license_plate, engine_type, mileage, ${ownerCol})
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [vin, make, model, year, license_plate || null, engine_type, mileage || 0, finalOwnerId]
    );
    return rows[0];
  } catch (error) {
    if (error.code === '23505') throw new Error('VIN already exists');
    throw error;
  }
}

/**
 * Get vehicle by ID with full details
 */
async function getVehicleById(id) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id
     FROM vehicles v
     WHERE v.id = $1`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Get vehicle by VIN
 */
async function getVehicleByVin(vin) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id
     FROM vehicles v
     WHERE v.vin = $1`,
    [vin]
  );
  return rows[0] || null;
}

/**
 * List vehicles for a specific owner
 */
async function listVehiclesForOwner(ownerId, limit = 50, offset = 0) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT * FROM vehicles 
     WHERE ${ownerCol} = $1 
     ORDER BY created_at DESC 
     LIMIT $2 OFFSET $3`,
    [ownerId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int as total FROM vehicles WHERE ${ownerCol} = $1`,
    [ownerId]
  );

  return { vehicles: rows, total: countRows[0].total };
}

/**
 * List all vehicles (admin only)
 */
async function listAllVehicles(limit = 100, offset = 0, filters = {}) {
  const ownerCol = await ownerColumn();
  let query = `SELECT v.*, v.${ownerCol} AS current_owner_id FROM vehicles v WHERE 1=1`;
  const params = [];

  if (filters.status) {
    params.push(filters.status);
    query += ` AND v.status = $${params.length}`;
  }

  if (filters.vin) {
    params.push(`%${filters.vin}%`);
    query += ` AND v.vin ILIKE $${params.length}`;
  }

  if (filters.make) {
    params.push(`%${filters.make}%`);
    query += ` AND v.make ILIKE $${params.length}`;
  }

  query += ` ORDER BY v.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  const { rows } = await pool.query(query, params);

  const { rows: countRows } = await pool.query('SELECT COUNT(*)::int as total FROM vehicles WHERE 1=1');
  
  return { vehicles: rows, total: countRows[0].total };
}

/**
 * Update vehicle (immutable fields: vin)
 */
async function updateVehicle(id, updates) {
  const allowedFields = ['make', 'model', 'year', 'license_plate', 'engine_type', 'color', 'mileage', 'status'];
  const filteredUpdates = Object.keys(updates)
    .filter(key => allowedFields.includes(key))
    .reduce((obj, key) => ({ ...obj, [key]: updates[key] }), {});

  if (Object.keys(filteredUpdates).length === 0) {
    return getVehicleById(id);
  }

  const setClauses = Object.keys(filteredUpdates).map((key, i) => `${key} = $${i + 1}`).join(', ');
  const values = [...Object.values(filteredUpdates), id];

  const { rows } = await pool.query(
    `UPDATE vehicles SET ${setClauses}, updated_at = now() WHERE id = $${values.length} RETURNING *`,
    values
  );

  return rows[0] || null;
}

/**
 * Lock a vehicle (admin only)
 */
async function lockVehicle(id, reason) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'locked', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

/**
 * Dispute a vehicle (admin only)
 */
async function disputeVehicle(id) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'disputed', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function markVehicleDisputed(id) {
  return disputeVehicle(id);
}

/**
 * Mark vehicle as stolen (admin only)
 */
async function markStolenVehicle(id) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'stolen', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function markVehicleStolen(id) {
  return markStolenVehicle(id);
}

/**
 * Restore vehicle to active status
 */
async function restoreVehicle(id) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'active', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

/**
 * List vehicles by specific owner (for ADMIN/SERVICE_CENTER search)
 */
async function listVehiclesByOwner(ownerId, limit = 50, offset = 0, filters = {}) {
  const ownerCol = await ownerColumn();
  let query = `SELECT v.*, v.${ownerCol} AS current_owner_id FROM vehicles v WHERE v.${ownerCol} = $1`;
  const params = [ownerId];

  if (filters.vin) {
    params.push(`%${filters.vin}%`);
    query += ` AND v.vin ILIKE $${params.length}`;
  }

  if (filters.make) {
    params.push(`%${filters.make}%`);
    query += ` AND v.make ILIKE $${params.length}`;
  }

  if (filters.status) {
    params.push(filters.status);
    query += ` AND v.status = $${params.length}`;
  }

  query += ` ORDER BY v.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  const { rows } = await pool.query(query, params);

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int as total FROM vehicles WHERE ${ownerCol} = $1`,
    [ownerId]
  );

  return { vehicles: rows, total: countRows[0].total };
}

/**
 * Check if vehicle has active disputes
 */
async function checkActiveDispute(vehicleId) {
  const { rows } = await pool.query(
    `SELECT * FROM vehicle_disputes 
     WHERE vehicle_id = $1 AND status IN ('open', 'investigating')
     LIMIT 1`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Check verification status of vehicle
 */
async function checkVerificationStatus(vehicleId) {
  const { rows } = await pool.query(
    `SELECT * FROM vehicle_verifications 
     WHERE vehicle_id = $1 
     ORDER BY created_at DESC 
     LIMIT 1`,
    [vehicleId]
  );
  return rows[0] || null;
}

/**
 * Transfer vehicle ownership with audit trail
 */
async function transferOwnership(vehicleId, toUserId, transferredBy, reason = '') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ownerCol = await ownerColumn();
    
    // Get current vehicle info
    const vehicleRes = await client.query(
      `SELECT v.*, v.${ownerCol} AS current_owner_id FROM vehicles v WHERE v.id = $1`,
      [vehicleId]
    );
    
    if (vehicleRes.rows.length === 0) {
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleRes.rows[0];
    const fromUserId = vehicle.current_owner_id;

    // Update vehicle owner
    await client.query(
      `UPDATE vehicles SET ${ownerCol} = $1, updated_at = now() WHERE id = $2`,
      [toUserId, vehicleId]
    );

    // Close the previous ownership period (if any)
    if (fromUserId) {
      await client.query(
        `UPDATE vehicle_ownership_history
         SET end_date = now()
         WHERE vehicle_id = $1 AND owner_id = $2 AND end_date IS NULL`,
        [vehicleId, fromUserId]
      );
    }

    // Create new ownership history entry (schema: vehicle_id, owner_id, start_date, created_by, transfer_reason)
    await client.query(
      `INSERT INTO vehicle_ownership_history (vehicle_id, owner_id, start_date, created_by, transfer_reason)
       VALUES ($1, $2, now(), $3, $4)
       RETURNING *`,
      [vehicleId, toUserId, transferredBy, reason]
    );

    // Create transfer log (schema: vehicle_id, from_user_id, to_user_id, notes, timestamp defaults to now())
    const logRes = await client.query(
      `INSERT INTO vehicle_transfer_logs (vehicle_id, from_user_id, to_user_id, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [vehicleId, fromUserId, toUserId, reason]
    );

    // Create audit log (schema: actor_id, action, resource_type, resource_id, new_values)
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, new_values)
       VALUES ($1, 'TRANSFER', 'VEHICLE', $2, $3)`,
      [transferredBy, vehicleId, JSON.stringify({ from: fromUserId, to: toUserId, reason })]
    );

    await client.query('COMMIT');

    return {
      vehicle_id: vehicleId,
      from_user_id: fromUserId,
      to_user_id: toUserId,
      transfer_date: new Date(),
      transfer_log: logRes.rows[0]
    };
  } catch (error) {
    await client.query('ROLLBACK');
    // Map common Postgres errors to friendlier messages where possible
    if (error && error.code === '23503') {
      // foreign key violation (referenced user or vehicle missing)
      throw new Error('Invalid user ID or referenced data does not exist');
    }
    if (error && error.code === '23505') {
      // unique violation
      throw new Error('Duplicate key constraint violation during transfer');
    }
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Update vehicle mileage
 */
async function updateMileage(vehicleId, mileage) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET mileage = $1, updated_at = now() WHERE id = $2 RETURNING *`,
    [mileage, vehicleId]
  );
  return rows[0] || null;
}

module.exports = {
  createVehicle,
  getVehicleById,
  getVehicleByVin,
  listVehiclesForOwner,
  listVehiclesByOwner,
  listAllVehicles,
  updateVehicle,
  lockVehicle,
  disputeVehicle,
  markVehicleDisputed,
  markStolenVehicle,
  markVehicleStolen,
  restoreVehicle,
  updateMileage,
  checkActiveDispute,
  checkVerificationStatus,
  transferOwnership
};
