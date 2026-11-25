const { pool } = require('../config/db');
const { hasColumn } = require('../utils/schemaCompat');

async function ownerColumn() {
  return (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
}

async function createVehicle(vehicleData) {
  const { vin, make, model, year, license_plate, engine_type, mileage, owner_id } = vehicleData;

  try {
    const ownerCol = await ownerColumn();
    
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
  } catch (error) { if (error) undefined; }
}

async function getVehicleById(id) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id,
            u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM vehicles v
     LEFT JOIN users u ON u.id = v.${ownerCol}
     WHERE v.id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function getVehicleByVin(vin) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id,
            u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM vehicles v
     LEFT JOIN users u ON u.id = v.${ownerCol}
     WHERE v.vin = $1`,
    [vin]
  );
  return rows[0] || null;
}

async function getVehicleByLicensePlate(licensePlate) {
  const ownerCol = await ownerColumn();
  const cleanPlate = (licensePlate || '').trim();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id,
            u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM vehicles v
     LEFT JOIN users u ON u.id = v.${ownerCol}
     WHERE LOWER(TRIM(v.license_plate)) = LOWER($1)`,
    [cleanPlate]
  );
  return rows[0] || null;
}

async function listVehiclesForOwner(ownerId, limit = 50, offset = 0) {
  const ownerCol = await ownerColumn();
  const { rows } = await pool.query(
    `SELECT v.*, v.${ownerCol} AS current_owner_id,
            u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
     FROM vehicles v
     LEFT JOIN users u ON u.id = v.${ownerCol}
     WHERE v.${ownerCol} = $1 
     ORDER BY v.created_at DESC 
     LIMIT $2 OFFSET $3`,
    [ownerId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int as total FROM vehicles WHERE ${ownerCol} = $1`,
    [ownerId]
  );

  return { vehicles: rows, total: countRows[0].total };
}

async function listAllVehicles(limit = 100, offset = 0, filters = {}) {
  const ownerCol = await ownerColumn();
  let query = `SELECT v.*, v.${ownerCol} AS current_owner_id,
                      u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
               FROM vehicles v
               LEFT JOIN users u ON u.id = v.${ownerCol}
               WHERE 1=1`;
  const params = [];

  if (filters.status) {
    params.push(filters.status);
    query += ` AND v.status = $${params.length}`;
  }

  if (filters.vin) {
    params.push(`%${filters.vin}%`);
    query += ` AND v.vin ILIKE $${params.length}`;
  }

  if (filters.license_plate) {
    params.push(`%${filters.license_plate.trim()}%`);
    query += ` AND v.license_plate ILIKE $${params.length}`;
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

async function lockVehicle(id) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'locked', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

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

async function restoreVehicle(id) {
  const { rows } = await pool.query(
    `UPDATE vehicles SET status = 'active', updated_at = now() WHERE id = $1 RETURNING *`,
    [id]
  );
  return rows[0] || null;
}

async function listVehiclesByOwner(ownerId, limit = 50, offset = 0, filters = {}) {
  const ownerCol = await ownerColumn();
  let query = `SELECT v.*, v.${ownerCol} AS current_owner_id,
                      u.username AS owner_username, u.name AS owner_name, u.email AS owner_email, u.phone AS owner_phone
               FROM vehicles v
               LEFT JOIN users u ON u.id = v.${ownerCol}
               WHERE v.${ownerCol} = $1`;
  const params = [ownerId];

  if (filters.vin) {
    params.push(`%${filters.vin}%`);
    query += ` AND v.vin ILIKE $${params.length}`;
  }

  if (filters.license_plate) {
    params.push(`%${filters.license_plate.trim()}%`);
    query += ` AND v.license_plate ILIKE $${params.length}`;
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

async function transferOwnership(vehicleId, toUserId, transferredBy, reason = '') {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const ownerCol = await ownerColumn();
    
    const vehicleRes = await client.query(
      `SELECT v.*, v.${ownerCol} AS current_owner_id FROM vehicles v WHERE v.id = $1`,
      [vehicleId]
    );
    
    if (vehicleRes.rows.length === 0) {
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleRes.rows[0];
    const fromUserId = vehicle.current_owner_id;

    await client.query(
      `UPDATE vehicles SET ${ownerCol} = $1, updated_at = now() WHERE id = $2`,
      [toUserId, vehicleId]
    );

    if (fromUserId) {
      await client.query(
        `UPDATE vehicle_ownership_history
         SET end_date = now()
         WHERE vehicle_id = $1 AND owner_id = $2 AND end_date IS NULL`,
        [vehicleId, fromUserId]
      );
    }

    await client.query(
      `INSERT INTO vehicle_ownership_history (vehicle_id, owner_id, start_date, created_by, transfer_reason)
       VALUES ($1, $2, now(), $3, $4)
       RETURNING *`,
      [vehicleId, toUserId, transferredBy, reason]
    );

    const logRes = await client.query(
      `INSERT INTO vehicle_transfer_logs (vehicle_id, from_user_id, to_user_id, notes)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [vehicleId, fromUserId, toUserId, reason]
    );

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
    if (error && error.code === '23505') {
      throw new Error('Duplicate key constraint violation during transfer');
    }
    throw error;
  } finally {
    client.release();
  }
}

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
  getVehicleByLicensePlate,
  listVehiclesForOwner,
  listVehiclesByOwner,
  listAllVehicles,
  updateVehicle,
  lockVehicle,
  markStolenVehicle,
  markVehicleStolen,
  restoreVehicle,
  updateMileage,
  transferOwnership
};
