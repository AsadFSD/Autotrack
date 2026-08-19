const { pool } = require('../config/db');
const { getIO } = require('../socket');
const { v4: uuidv4 } = require('uuid');

/**
 * Transfer Service - Handles simplified vehicle ownership transfer
 * Supports both registered users and unregistered owner emails
 */

/**
 * Initiate transfer to registered user
 * @param {string} vehicleId - Vehicle ID to transfer
 * @param {string} fromUserId - Current owner ID
 * @param {object} transferData - { recipientEmail, recipientId, transferReason }
 * @returns {object} Transfer record with pending status
 */
async function initiateTransferToRegisteredUser(vehicleId, fromUserId, transferData) {
  const { recipientEmail, recipientId, transferReason = '' } = transferData;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Verify vehicle exists
    const vehicleRes = await client.query(
      'SELECT * FROM vehicles WHERE id = $1',
      [vehicleId]
    );
    if (vehicleRes.rows.length === 0) {
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleRes.rows[0];

    // Verify vehicle is in active status
    if (vehicle.status !== 'active') {
      throw new Error(`Cannot transfer vehicle with status: ${vehicle.status}`);
    }

    // Verify current owner matches
    const currentOwnerId = vehicle.current_owner_id || vehicle.owner_id;
    if (String(currentOwnerId) !== String(fromUserId)) {
      throw new Error('You are not the current owner of this vehicle');
    }

    // Verify recipient exists
    const recipientRes = await client.query(
      'SELECT id, email, (first_name || \' \' || last_name) AS name FROM users WHERE id = $1',
      [recipientId]
    );
    if (recipientRes.rows.length === 0) {
      throw new Error('Recipient user not found');
    }

    const recipient = recipientRes.rows[0];

    // Verify recipient email matches
    if (recipient.email !== recipientEmail) {
      throw new Error('Recipient email does not match');
    }

    // Create transfer record
    const transferId = uuidv4();
    const transferRes = await client.query(
      `INSERT INTO vehicle_transfers 
        (id, vehicle_id, from_user_id, to_user_id, transfer_type, status, transfer_reason, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, now(), now())
       RETURNING *`,
      [transferId, vehicleId, fromUserId, recipientId, 'registered', 'pending', transferReason]
    );

    await client.query('COMMIT');

    return {
      id: transferId,
      vehicleId,
      fromUserId,
      toUserId: recipientId,
      toUserName: recipient.name,
      toUserEmail: recipient.email,
      transferType: 'registered',
      status: 'pending',
      transferReason,
      createdAt: new Date()
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Initiate transfer to unregistered owner
 * @param {string} vehicleId - Vehicle ID to transfer
 * @param {string} fromUserId - Current owner ID
 * @param {object} transferData - { recipientEmail, recipientName, transferReason }
 * @returns {object} Transfer record with pending status
 */
async function initiateTransferToUnregisteredOwner(vehicleId, fromUserId, transferData) {
  const { recipientEmail, recipientName, transferReason = '' } = transferData;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Verify vehicle exists
    const vehicleRes = await client.query(
      'SELECT * FROM vehicles WHERE id = $1',
      [vehicleId]
    );
    if (vehicleRes.rows.length === 0) {
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleRes.rows[0];

    // Verify vehicle is in active status
    if (vehicle.status !== 'active') {
      throw new Error(`Cannot transfer vehicle with status: ${vehicle.status}`);
    }

    // Verify current owner matches
    const currentOwnerId = vehicle.current_owner_id || vehicle.owner_id;
    if (String(currentOwnerId) !== String(fromUserId)) {
      throw new Error('You are not the current owner of this vehicle');
    }

    // Check if email already exists in system
    const existingUserRes = await client.query(
      'SELECT id FROM users WHERE email = $1',
      [recipientEmail]
    );

    if (existingUserRes.rows.length > 0) {
      // Email already registered - use that user ID
      return initiateTransferToRegisteredUser(vehicleId, fromUserId, {
        recipientEmail,
        recipientId: existingUserRes.rows[0].id,
        transferReason
      });
    }

    // Create transfer record for unregistered owner
    const transferId = uuidv4();
    const transferRes = await client.query(
      `INSERT INTO vehicle_transfers 
        (id, vehicle_id, from_user_id, to_user_id, transfer_type, status, transfer_reason, recipient_email, recipient_name, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, now(), now())
       RETURNING *`,
      [transferId, vehicleId, fromUserId, null, 'unregistered', 'pending', transferReason, recipientEmail, recipientName]
    );

    await client.query('COMMIT');

    return {
      id: transferId,
      vehicleId,
      fromUserId,
      toUserId: null,
      toUserName: recipientName,
      toUserEmail: recipientEmail,
      transferType: 'unregistered',
      status: 'pending',
      transferReason,
      createdAt: new Date()
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Accept a pending transfer (registered user or newly registered account)
 * @param {string} transferId - Transfer ID
 * @param {string} recipientUserId - User accepting the transfer
 * @returns {object} Updated transfer with completed ownership history
 */
async function acceptTransfer(transferId, recipientUserId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get transfer record
    const transferRes = await client.query(
      'SELECT * FROM vehicle_transfers WHERE id = $1',
      [transferId]
    );

    if (transferRes.rows.length === 0) {
      throw new Error('Transfer not found');
    }

    const transfer = transferRes.rows[0];

    // Verify transfer is pending
    if (transfer.status !== 'pending') {
      throw new Error(`Transfer is already ${transfer.status}`);
    }

    // For registered transfers: verify recipient matches
    if (transfer.transfer_type === 'registered') {
      if (String(transfer.to_user_id) !== String(recipientUserId)) {
        throw new Error('You are not the intended recipient');
      }
    }
    // For unregistered transfers: verify email and set user ID
    else if (transfer.transfer_type === 'unregistered') {
      const userRes = await client.query(
        'SELECT id, email FROM users WHERE id = $1',
        [recipientUserId]
      );
      if (userRes.rows.length === 0) {
        throw new Error('User not found');
      }

      if (userRes.rows[0].email !== transfer.recipient_email) {
        throw new Error('Your email does not match the transfer invitation');
      }

      // Update transfer with user ID
      await client.query(
        'UPDATE vehicle_transfers SET to_user_id = $1 WHERE id = $2',
        [recipientUserId, transferId]
      );
    }

    // Get vehicle
    const vehicleRes = await client.query(
      'SELECT * FROM vehicles WHERE id = $1',
      [transfer.vehicle_id]
    );

    if (vehicleRes.rows.length === 0) {
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleRes.rows[0];

    // Close previous ownership record
    await client.query(
      'UPDATE vehicle_ownership_history SET end_date = now() WHERE vehicle_id = $1 AND end_date IS NULL',
      [transfer.vehicle_id]
    );

    // Create new ownership history record
    await client.query(
      `INSERT INTO vehicle_ownership_history 
        (vehicle_id, owner_id, start_date, created_by)
       VALUES ($1, $2, now(), $3)`,
      [transfer.vehicle_id, recipientUserId, recipientUserId]
    );

    // Update vehicle ownership
    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, updated_at = now() WHERE id = $2',
      [recipientUserId, transfer.vehicle_id]
    );

    // Mark transfer as accepted
    await client.query(
      'UPDATE vehicle_transfers SET status = $1, accepted_at = now() WHERE id = $2',
      [transfer.transfer_type === 'unregistered' ? 'accepted_and_registered' : 'accepted', transferId]
    );

    await client.query('COMMIT');

    // Emit socket events
    try {
      const io = getIO();
      io.to('admin:feed').emit('vehicle:transfer_completed', {
        transferId,
        vehicleId: transfer.vehicle_id,
        from: transfer.from_user_id,
        to: recipientUserId,
        timestamp: new Date()
      });
      io.to(`user:${transfer.from_user_id}`).emit('vehicle:transfer_accepted', {
        transferId,
        vehicleId: transfer.vehicle_id
      });
      io.to(`user:${recipientUserId}`).emit('vehicle:transfer_received', {
        transferId,
        vehicleId: transfer.vehicle_id
      });
    } catch (socketErr) {
      console.error('Socket emission failed:', socketErr.message);
    }

    return {
      transferId,
      vehicleId: transfer.vehicle_id,
      fromUserId: transfer.from_user_id,
      toUserId: recipientUserId,
      status: transfer.transfer_type === 'unregistered' ? 'accepted_and_registered' : 'accepted',
      message: 'Transfer accepted successfully'
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Reject a pending transfer
 * @param {string} transferId - Transfer ID
 * @param {string} recipientUserId - User rejecting the transfer
 * @returns {object} Updated transfer with rejected status
 */
async function rejectTransfer(transferId, recipientUserId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const transferRes = await client.query(
      'SELECT * FROM vehicle_transfers WHERE id = $1',
      [transferId]
    );

    if (transferRes.rows.length === 0) {
      throw new Error('Transfer not found');
    }

    const transfer = transferRes.rows[0];

    if (transfer.status !== 'pending') {
      throw new Error(`Transfer is already ${transfer.status}`);
    }

    // Verify recipient
    if (transfer.transfer_type === 'registered') {
      if (String(transfer.to_user_id) !== String(recipientUserId)) {
        throw new Error('You cannot reject this transfer');
      }
    } else if (transfer.transfer_type === 'unregistered') {
      const userRes = await client.query(
        'SELECT email FROM users WHERE id = $1',
        [recipientUserId]
      );
      if (userRes.rows.length === 0 || userRes.rows[0].email !== transfer.recipient_email) {
        throw new Error('You cannot reject this transfer');
      }
    }

    // Mark as rejected
    await client.query(
      'UPDATE vehicle_transfers SET status = $1, rejected_at = now() WHERE id = $2',
      ['rejected', transferId]
    );

    await client.query('COMMIT');

    // Emit socket events
    try {
      const io = getIO();
      io.to(`user:${transfer.from_user_id}`).emit('vehicle:transfer_rejected', {
        transferId,
        vehicleId: transfer.vehicle_id,
        rejectedBy: recipientUserId
      });
    } catch (socketErr) {
      console.error('Socket emission failed:', socketErr.message);
    }

    return {
      transferId,
      vehicleId: transfer.vehicle_id,
      status: 'rejected',
      message: 'Transfer rejected'
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get transfer details
 * @param {string} transferId - Transfer ID
 * @returns {object} Transfer record with user details
 */
async function getTransferDetails(transferId) {
  const query = `
    SELECT 
      vt.*,
      (u_from.first_name || ' ' || u_from.last_name) AS from_first_name,
      u_from.email AS from_email,
      (u_to.first_name || ' ' || u_to.last_name) AS to_first_name,
      u_to.email AS to_email,
      v.vin,
      v.make,
      v.model,
      v.year
    FROM vehicle_transfers vt
    LEFT JOIN users u_from ON vt.from_user_id = u_from.id
    LEFT JOIN users u_to ON vt.to_user_id = u_to.id
    LEFT JOIN vehicles v ON vt.vehicle_id = v.id
    WHERE vt.id = $1
  `;

  const { rows } = await pool.query(query, [transferId]);
  return rows[0] || null;
}

/**
 * Get pending transfers for a user
 * @param {string} userId - User ID
 * @param {number} limit - Records limit
 * @param {number} offset - Records offset
 * @returns {object} { transfers, total }
 */
async function getPendingTransfersForUser(userId, limit = 50, offset = 0) {
  const query = `
    SELECT 
      vt.*,
      (u_from.first_name || ' ' || u_from.last_name) AS from_first_name,
      u_from.email AS from_email,
      v.vin,
      v.make,
      v.model,
      v.year,
      v.license_plate
    FROM vehicle_transfers vt
    LEFT JOIN users u_from ON vt.from_user_id = u_from.id
    LEFT JOIN vehicles v ON vt.vehicle_id = v.id
    WHERE (vt.to_user_id = $1 OR vt.recipient_email = (SELECT email FROM users WHERE id = $1))
      AND vt.status = 'pending'
    ORDER BY vt.created_at DESC
    LIMIT $2 OFFSET $3
  `;

  const { rows } = await pool.query(query, [userId, limit, offset]);

  const countRes = await pool.query(
    `SELECT COUNT(*)::int as total FROM vehicle_transfers 
     WHERE (to_user_id = $1 OR recipient_email = (SELECT email FROM users WHERE id = $1))
       AND status = 'pending'`,
    [userId]
  );

  return {
    transfers: rows,
    total: countRes.rows[0].total
  };
}

/**
 * Get transfer history for a vehicle
 * @param {string} vehicleId - Vehicle ID
 * @param {number} limit - Records limit
 * @param {number} offset - Records offset
 * @returns {object} { transfers, total }
 */
async function getVehicleTransferHistory(vehicleId, limit = 50, offset = 0) {
  const query = `
    SELECT 
      vt.*,
      (u_from.first_name || ' ' || u_from.last_name) AS from_first_name,
      u_from.email AS from_email,
      (u_to.first_name || ' ' || u_to.last_name) AS to_first_name,
      u_to.email AS to_email
    FROM vehicle_transfers vt
    LEFT JOIN users u_from ON vt.from_user_id = u_from.id
    LEFT JOIN users u_to ON vt.to_user_id = u_to.id
    WHERE vt.vehicle_id = $1
    ORDER BY vt.created_at DESC
    LIMIT $2 OFFSET $3
  `;

  const { rows } = await pool.query(query, [vehicleId, limit, offset]);

  const countRes = await pool.query(
    'SELECT COUNT(*)::int as total FROM vehicle_transfers WHERE vehicle_id = $1',
    [vehicleId]
  );

  return {
    transfers: rows,
    total: countRes.rows[0].total
  };
}

/**
 * Get vehicle by VIN with service history (minimal owner info)
 * Used for unregistered owner discovery at service centers
 * Shows: vehicle details, all services, all maintenance
 * Hides: owner names, personal contact info
 */
async function getVehicleByVinForDiscovery(vin) {
  // Get vehicle and minimal owner info
  const vehicleRes = await pool.query(
    `SELECT 
      v.id, v.vin, v.make, v.model, v.year, v.engine_type, v.color, v.mileage, v.status, v.created_at,
      u.id as current_owner_id, u.email as current_owner_email
     FROM vehicles v
     LEFT JOIN users u ON v.current_owner_id = u.id
     WHERE v.vin = $1`,
    [vin]
  );

  if (vehicleRes.rows.length === 0) {
    return null;
  }

  const vehicle = vehicleRes.rows[0];

  // Get all service records (no owner attribution)
  const servicesRes = await pool.query(
    `SELECT 
      id, vehicle_id, service_type, service_date, mileage_recorded, cost, description, created_at
     FROM service_records
     WHERE vehicle_id = $1
     ORDER BY service_date DESC NULLS LAST`,
    [vehicle.id]
  );

  // Get maintenance schedule
  const maintenanceRes = await pool.query(
    `SELECT 
      id, vehicle_id, service_type, next_service_date, last_service_date, notes
     FROM maintenance_schedules
     WHERE vehicle_id = $1`,
    [vehicle.id]
  );

  // Check for pending unregistered transfer
  const transferRes = await pool.query(
    `SELECT 
      id, from_user_id, transfer_type, status, transfer_reason, recipient_name, created_at
     FROM vehicle_transfers
     WHERE vehicle_id = $1 AND status = 'pending' AND transfer_type = 'unregistered'
     ORDER BY created_at DESC LIMIT 1`,
    [vehicle.id]
  );

  const pendingTransfer = transferRes.rows.length > 0 ? transferRes.rows[0] : null;

  return {
    id: vehicle.id,
    vin: vehicle.vin,
    make: vehicle.make,
    model: vehicle.model,
    year: vehicle.year,
    engine: vehicle.engine,
    color: vehicle.color,
    mileage: vehicle.mileage,
    status: vehicle.status,
    createdAt: vehicle.created_at,
    services: servicesRes.rows,
    maintenanceSchedule: maintenanceRes.rows,
    hasPendingTransfer: !!pendingTransfer,
    pendingTransferId: pendingTransfer?.id || null
  };
}

/**
 * Accept transfer via VIN discovery (unregistered owner claims vehicle by creating account)
 * @param {string} transferId - Transfer ID
 * @param {string} newUserId - Newly created user ID
 * @returns {object} Updated transfer with completed ownership history
 */
async function acceptTransferViaDiscovery(transferId, newUserId) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Get transfer record
    const transferRes = await client.query(
      'SELECT * FROM vehicle_transfers WHERE id = $1',
      [transferId]
    );

    if (transferRes.rows.length === 0) {
      throw new Error('Transfer not found');
    }

    const transfer = transferRes.rows[0];

    // Verify this is an unregistered transfer
    if (transfer.transfer_type !== 'unregistered') {
      throw new Error('This transfer is not for unregistered owners');
    }

    if (transfer.status !== 'pending') {
      throw new Error(`Transfer status is already: ${transfer.status}`);
    }

    // Get vehicle to verify ownership update
    const vehicleRes = await client.query(
      'SELECT * FROM vehicles WHERE id = $1',
      [transfer.vehicle_id]
    );

    const vehicle = vehicleRes.rows[0];
    const currentOwnerId = vehicle.current_owner_id || vehicle.owner_id;

    // Get new user details for history
    const newUserRes = await client.query(
      'SELECT id, email, (first_name || \' \' || last_name) AS name FROM users WHERE id = $1',
      [newUserId]
    );

    const newUser = newUserRes.rows[0];

    // Close previous ownership record
    await client.query(
      `UPDATE vehicle_ownership_history 
       SET end_date = now()
       WHERE vehicle_id = $1 AND end_date IS NULL`,
      [transfer.vehicle_id]
    );

    // Create new ownership record
    const ownershipId = uuidv4();
    await client.query(
      `INSERT INTO vehicle_ownership_history 
        (id, vehicle_id, owner_id, transfer_id, start_date, created_at)
       VALUES ($1, $2, $3, $4, now(), now())`,
      [ownershipId, transfer.vehicle_id, newUserId, transferId]
    );

    // Update vehicle current_owner_id
    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, status = $2, updated_at = now() WHERE id = $3',
      [newUserId, 'active', transfer.vehicle_id]
    );

    // Update transfer status to accepted_and_registered (since they just created account)
    await client.query(
      `UPDATE vehicle_transfers 
       SET status = $1, to_user_id = $2, accepted_at = now(), updated_at = now()
       WHERE id = $3`,
      ['accepted_and_registered', newUserId, transferId]
    );

    await client.query('COMMIT');

    // Emit socket events
    const io = getIO();
    io.to('admin:feed').emit('transfer:completed', {
      transferId,
      vehicleId: transfer.vehicle_id,
      vin: vehicle.vin,
      from: currentOwnerId,
      to: newUserId,
      toName: newUser.name,
      transferType: 'unregistered_discovery',
      timestamp: new Date()
    });

    io.to(`user:${newUserId}`).emit('transfer:accepted', {
      transferId,
      vehicleId: transfer.vehicle_id,
      vin: vehicle.vin,
      message: 'Vehicle transfer completed! You are now the owner.'
    });

    return {
      success: true,
      transferId,
      vehicleId: transfer.vehicle_id,
      status: 'accepted_and_registered',
      newOwnerId: newUserId
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  initiateTransferToRegisteredUser,
  initiateTransferToUnregisteredOwner,
  acceptTransfer,
  rejectTransfer,
  getTransferDetails,
  getPendingTransfersForUser,
  getVehicleTransferHistory,
  getVehicleByVinForDiscovery,
  acceptTransferViaDiscovery
};
