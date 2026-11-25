const { pool } = require('../config/db');
const vehicleModel = require('../models/vehicle.model');
const serviceCenterModel = require('../models/serviceCenter.model');
const memberModel = require('../models/member.model');

async function validateTransferPreconditions(vehicleId, toUserId, serviceCenterId, branchId) {
  const errors = [];

  const vehicle = await vehicleModel.getVehicleById(vehicleId);
  if (!vehicle) errors.push('Vehicle not found');
  if (vehicle && vehicle.status !== 'active') errors.push(`Vehicle status is ${vehicle.status}, must be active`);

  const sc = await serviceCenterModel.getServiceCenterById(serviceCenterId);
  if (!sc) errors.push('Service center not found');
  if (sc && sc.status !== 'active') errors.push(`Service center is ${sc.status}, must be active`);

  const branch = await serviceCenterModel.getBranchById(branchId);
  if (!branch) errors.push('Branch not found');
  if (branch && branch.status !== 'active') errors.push('Branch is inactive');

  if (errors.length > 0) throw new Error(errors.join('; '));

  return { vehicle, sc, branch };
}

async function executeTransfer(data) {
  const {
    vehicle_id,
    to_user_id,
    from_user_id,
    service_center_id,
    branch_id,
    performed_by_member_id,
    performed_by_user_id,
    transfer_notes = ''
  } = data;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: vehicleRows } = await client.query(
      `SELECT id, current_owner_id, status
       FROM vehicles
       WHERE id = $1
       FOR UPDATE`,
      [vehicle_id]
    );
    const lockedVehicle = vehicleRows[0];
    if (!lockedVehicle) throw new Error('Vehicle not found');
    if (lockedVehicle.status !== 'active') throw new Error(`Vehicle status is ${lockedVehicle.status}, must be active`);

    await validateTransferPreconditions(vehicle_id, to_user_id, service_center_id, branch_id);

    const member = await memberModel.getMemberById(performed_by_member_id);
    if (!member || member.status !== 'active') {
      throw new Error('Member not active or not found');
    }
    if (String(member.branch_id) !== String(branch_id) || String(member.service_center_id) !== String(service_center_id)) {
      throw new Error('Member scope does not match branch/service center');
    }

    const fromUserId = from_user_id || lockedVehicle.current_owner_id || null;
    if (fromUserId && String(fromUserId) === String(to_user_id)) {
      throw new Error('Transfer target must differ from current owner');
    }

    await client.query(
      'UPDATE vehicle_ownership_history SET end_date = now() WHERE vehicle_id = $1 AND end_date IS NULL',
      [vehicle_id]
    );

    const { rows: newOwnership } = await client.query(
      `INSERT INTO vehicle_ownership_history 
        (vehicle_id, owner_id, start_date, created_by, transfer_reason, notes)
       VALUES ($1, $2, now(), $3, 'transfer', $4)
       RETURNING *`,
      [vehicle_id, to_user_id, performed_by_user_id, transfer_notes]
    );

    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, updated_at = now() WHERE id = $2',
      [to_user_id, vehicle_id]
    );

    const { rows: transferLog } = await client.query(
      `INSERT INTO vehicle_transfer_logs 
        (vehicle_id, from_user_id, to_user_id, service_center_id, branch_id, verified_by_member_id, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [vehicle_id, fromUserId, to_user_id, service_center_id, branch_id, performed_by_member_id, transfer_notes]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, new_values)
       VALUES ($1, 'ownership_transfer', 'vehicle', $2, $3)`,
      [performed_by_user_id, vehicle_id, JSON.stringify({ from: fromUserId, to: to_user_id })]
    );

    await client.query('COMMIT');

    return {
      success: true,
      vehicle_id,
      new_owner_id: to_user_id,
      transfer_log: transferLog[0],
      ownership_history: newOwnership[0]
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}


async function reverseTransfer(vehicleId, adminId, reason) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: vehicleRows } = await client.query(
      `SELECT id FROM vehicles WHERE id = $1 FOR UPDATE`,
      [vehicleId]
    );
    if (!vehicleRows.length) {
      throw new Error('Vehicle not found');
    }

    const { rows: prevOwnership } = await client.query(
      `SELECT * FROM vehicle_ownership_history 
       WHERE vehicle_id = $1 
       ORDER BY start_date DESC 
       LIMIT 2 OFFSET 1`,
      [vehicleId]
    );

    if (prevOwnership.length === 0) {
      throw new Error('No previous ownership record found');
    }

    const previousOwnerId = prevOwnership[0].owner_id;

    await client.query(
      'UPDATE vehicle_ownership_history SET end_date = now() WHERE vehicle_id = $1 AND end_date IS NULL',
      [vehicleId]
    );

    const { rows: restoredOwnership } = await client.query(
      `INSERT INTO vehicle_ownership_history 
        (vehicle_id, owner_id, start_date, created_by, transfer_reason, notes)
       VALUES ($1, $2, now(), $3, 'transfer_reversed', $4)
       RETURNING *`,
      [vehicleId, previousOwnerId, adminId, reason]
    );

    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, updated_at = now() WHERE id = $2',
      [previousOwnerId, vehicleId]
    );

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, new_values)
       VALUES ($1, 'ownership_transfer_reversed', 'vehicle', $2, $3)`,
      [adminId, vehicleId, JSON.stringify({ reason })]
    );

    await client.query('COMMIT');

    return {
      success: true,
      vehicle_id: vehicleId,
      restored_owner_id: previousOwnerId,
      ownership_history: restoredOwnership[0]
    };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  executeTransfer,
  reverseTransfer,
  validateTransferPreconditions
};
