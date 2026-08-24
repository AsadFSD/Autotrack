const { pool } = require('../config/db');
const { createAndEmitNotification } = require('../controllers/notification.controller');

/**
 * Vehicle Transfer Service
 * Handles vehicle transfers between users (registered and unregistered)
 */

/**
 * Create a new vehicle transfer
 * @param {Object} data - Transfer data
 * @returns {Promise<Object>} - Created transfer record
 */
async function createTransfer(data) {
  const client = await pool.connect();
  try {
    const {
      vehicle_id,
      from_user_id,
      to_user_id,
      transfer_type = 'registered',
      transfer_reason,
      recipient_email,
      recipient_name
    } = data;

    await client.query('BEGIN');

    // Validate vehicle exists and user owns it
    const vehicleCheck = await client.query(
      `SELECT id, current_owner_id, owner_id FROM vehicles WHERE id = $1`,
      [vehicle_id]
    );

    if (vehicleCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      throw new Error('Vehicle not found');
    }

    const vehicle = vehicleCheck.rows[0];
    const actualOwnerId = vehicle.current_owner_id || vehicle.owner_id;

    if (String(actualOwnerId) !== String(from_user_id)) {
      await client.query('ROLLBACK');
      throw new Error('Only the vehicle owner can initiate a transfer');
    }

    // For registered transfers, verify recipient exists
    if (transfer_type === 'registered' && !to_user_id) {
      await client.query('ROLLBACK');
      throw new Error('Recipient user ID is required for registered transfers');
    }

    // Create the transfer record
    const { rows } = await client.query(
      `INSERT INTO vehicle_transfers 
       (vehicle_id, from_user_id, to_user_id, transfer_type, transfer_reason, recipient_email, recipient_name, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'pending')
       RETURNING *`,
      [vehicle_id, from_user_id, to_user_id || null, transfer_type, transfer_reason, recipient_email || null, recipient_name || null]
    );

    await client.query('COMMIT');

    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get transfer by ID
 * @param {string} transferId - Transfer UUID
 * @returns {Promise<Object|null>} - Transfer record or null
 */
async function getTransferById(transferId) {
  const { rows } = await pool.query(
    `SELECT vt.*, 
            v.vin, v.make, v.model, v.year,
            fu.first_name as from_first_name, fu.last_name as from_last_name, fu.email as from_email,
            tu.first_name as to_first_name, tu.last_name as to_last_name, tu.email as to_email
     FROM vehicle_transfers vt
     INNER JOIN vehicles v ON vt.vehicle_id = v.id
     INNER JOIN users fu ON vt.from_user_id = fu.id
     LEFT JOIN users tu ON vt.to_user_id = tu.id
     WHERE vt.id = $1`,
    [transferId]
  );

  return rows[0] || null;
}

/**
 * Get transfers for a user (as sender or recipient)
 * @param {string} userId - User UUID
 * @param {string} role - User role ('owner', 'admin')
 * @returns {Promise<Array>} - Array of transfer records
 */
async function getUserTransfers(userId, role = 'owner') {
  let query;
  let params;

  if (role === 'admin') {
    query = `
      SELECT vt.*, 
             v.vin, v.make, v.model, v.year,
             fu.first_name as from_first_name, fu.last_name as from_last_name,
             tu.first_name as to_first_name, tu.last_name as to_last_name
      FROM vehicle_transfers vt
      INNER JOIN vehicles v ON vt.vehicle_id = v.id
      INNER JOIN users fu ON vt.from_user_id = fu.id
      LEFT JOIN users tu ON vt.to_user_id = tu.id
      ORDER BY vt.created_at DESC
    `;
    params = [];
  } else {
    query = `
      SELECT vt.*, 
             v.vin, v.make, v.model, v.year,
             fu.first_name as from_first_name, fu.last_name as from_last_name,
             tu.first_name as to_first_name, tu.last_name as to_last_name
      FROM vehicle_transfers vt
      INNER JOIN vehicles v ON vt.vehicle_id = v.id
      INNER JOIN users fu ON vt.from_user_id = fu.id
      LEFT JOIN users tu ON vt.to_user_id = tu.id
      WHERE vt.from_user_id = $1 OR vt.to_user_id = $1 OR vt.recipient_email = $2
      ORDER BY vt.created_at DESC
    `;
    params = [userId, userId];
  }

  const { rows } = await pool.query(query, params);
  return rows;
}

/**
 * Accept a vehicle transfer
 * @param {string} transferId - Transfer UUID
 * @param {string} userId - User accepting the transfer
 * @returns {Promise<Object>} - Updated transfer record
 */
async function acceptTransfer(transferId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // Get transfer and verify recipient
    const transfer = await getTransferById(transferId);
    if (!transfer) {
      await client.query('ROLLBACK');
      throw new Error('Transfer not found');
    }

    if (transfer.status !== 'pending') {
      await client.query('ROLLBACK');
      throw new Error('Transfer is no longer pending');
    }

    // Verify the user is the intended recipient
    const isRegisteredRecipient = transfer.to_user_id && String(transfer.to_user_id) === String(userId);
    const isUnregisteredRecipient = transfer.recipient_email;

    if (!isRegisteredRecipient && !isUnregisteredRecipient) {
      await client.query('ROLLBACK');
      throw new Error('You are not the intended recipient of this transfer');
    }

    // Update transfer status
    const { rows } = await client.query(
      `UPDATE vehicle_transfers 
       SET status = 'accepted', accepted_at = now(), updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [transferId]
    );

    // Update vehicle ownership
    await client.query(
      `UPDATE vehicles 
       SET current_owner_id = $1, transferred_at = now()
       WHERE id = $2`,
      [userId, transfer.vehicle_id]
    );

    // Log ownership change
    await client.query(
      `INSERT INTO vehicle_ownership_history 
       (vehicle_id, previous_owner_id, new_owner_id, transfer_date, transfer_id, ownership_type)
       VALUES ($1, $2, $3, now(), $4, 'transfer')`,
      [transfer.vehicle_id, transfer.from_user_id, userId, transferId]
    );

    await client.query('COMMIT');

    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Reject a vehicle transfer
 * @param {string} transferId - Transfer UUID
 * @param {string} userId - User rejecting the transfer
 * @param {string} reason - Rejection reason
 * @returns {Promise<Object>} - Updated transfer record
 */
async function rejectTransfer(transferId, userId, reason = null) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const transfer = await getTransferById(transferId);
    if (!transfer) {
      await client.query('ROLLBACK');
      throw new Error('Transfer not found');
    }

    if (transfer.status !== 'pending') {
      await client.query('ROLLBACK');
      throw new Error('Transfer is no longer pending');
    }

    // Only recipient can reject
    const isRecipient = (transfer.to_user_id && String(transfer.to_user_id) === String(userId));
    if (!isRecipient) {
      await client.query('ROLLBACK');
      throw new Error('Only the recipient can reject a transfer');
    }

    const { rows } = await client.query(
      `UPDATE vehicle_transfers 
       SET status = 'rejected', rejected_at = now(), updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [transferId]
    );

    await client.query('COMMIT');

    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Cancel a vehicle transfer
 * @param {string} transferId - Transfer UUID
 * @param {string} userId - User cancelling the transfer
 * @returns {Promise<Object>} - Updated transfer record
 */
async function cancelTransfer(transferId, userId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const transfer = await getTransferById(transferId);
    if (!transfer) {
      await client.query('ROLLBACK');
      throw new Error('Transfer not found');
    }

    if (transfer.status !== 'pending') {
      await client.query('ROLLBACK');
      throw new Error('Transfer is no longer pending');
    }

    // Only sender can cancel
    if (String(transfer.from_user_id) !== String(userId)) {
      await client.query('ROLLBACK');
      throw new Error('Only the sender can cancel a transfer');
    }

    const { rows } = await client.query(
      `UPDATE vehicle_transfers 
       SET status = 'cancelled', updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [transferId]
    );

    await client.query('COMMIT');

    return rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get pending transfers for a user
 * @param {string} userId - User UUID
 * @returns {Promise<Array>} - Array of pending transfer records
 */
async function getPendingTransfers(userId) {
  const { rows } = await pool.query(
    `SELECT vt.*, 
            v.vin, v.make, v.model, v.year,
            fu.first_name as from_first_name, fu.last_name as from_last_name
     FROM vehicle_transfers vt
     INNER JOIN vehicles v ON vt.vehicle_id = v.id
     INNER JOIN users fu ON vt.from_user_id = fu.id
     WHERE (vt.to_user_id = $1 OR vt.recipient_email = $2)
       AND vt.status = 'pending'
     ORDER BY vt.created_at DESC`,
    [userId, userId]
  );

  return rows;
}

module.exports = {
  createTransfer,
  getTransferById,
  getUserTransfers,
  acceptTransfer,
  rejectTransfer,
  cancelTransfer,
  getPendingTransfers
};
