const { pool } = require('../config/db');
const vehicleModel = require('../models/vehicle.model');
const ownershipModel = require('../models/ownership.model');
const verificationModel = require('../models/verification.model');
const transferLogModel = require('../models/transferLog.model');
const serviceCenterModel = require('../models/serviceCenter.model');
const memberModel = require('../models/member.model');

/**
 * Validate transfer preconditions
 */
async function validateTransferPreconditions(vehicleId, toUserId, serviceCenterId, branchId) {
  const errors = [];

  // Check vehicle exists and is active
  const vehicle = await vehicleModel.getVehicleById(vehicleId);
  if (!vehicle) errors.push('Vehicle not found');
  if (vehicle && vehicle.status !== 'active') errors.push(`Vehicle status is ${vehicle.status}, must be active`);

  // Check service center is active
  const sc = await serviceCenterModel.getServiceCenterById(serviceCenterId);
  if (!sc) errors.push('Service center not found');
  if (sc && sc.status !== 'active') errors.push(`Service center is ${sc.status}, must be active`);

  // Check branch is active
  const branch = await serviceCenterModel.getBranchById(branchId);
  if (!branch) errors.push('Branch not found');
  if (branch && branch.status !== 'active') errors.push('Branch is inactive');

  if (errors.length > 0) throw new Error(errors.join('; '));

  return { vehicle, sc, branch };
}

/**
 * Initiate ownership transfer verification
 * Asks for daily usage instead of mileage
 * 
 * Daily usage params:
 * - daily_km: kilometers driven per day (avg)
 * - frequency: how often vehicle is used (daily, weekly, occasional)
 * 
 * These are used to estimate current mileage
 */
async function initiateTransferVerification(data) {
  const { 
    vehicle_id, 
    requested_by_user_id, 
    branch_id,
    daily_km = null,
    frequency = 'daily',
    other_details = ''
  } = data;

  // Estimate mileage based on daily usage
  const estimatedMileage = estimateMileageFromDailyUsage(daily_km, frequency);

  // Create verification request
  const verification = await verificationModel.createVerification({
    vehicle_id,
    requested_by_user_id,
    branch_id
  });

  // Store usage details in notes for reference
  const usageNotes = `Daily Usage: ${daily_km}km/day, Frequency: ${frequency}, Estimated Current Mileage: ${estimatedMileage}km. ${other_details}`;
  await pool.query(
    'UPDATE vehicle_verifications SET notes = $1 WHERE id = $2',
    [usageNotes, verification.id]
  );

  return { ...verification, estimated_mileage: estimatedMileage };
}

/**
 * Estimate mileage from daily usage
 * Calculation based on frequency and daily km
 */
function estimateMileageFromDailyUsage(dailyKm, frequency) {
  if (!dailyKm || dailyKm === 0) return 0;

  const frequencyMultipliers = {
    'daily': 365,          // driven every day
    'weekly': 52 * 4,      // 4 times per week = ~208 days/year
    'occasional': 52,      // once per week = 52 days/year
    'rarely': 26           // twice a month = 26 days/year
  };

  const daysPerYear = frequencyMultipliers[frequency] || 365;
  const estimatedYearly = dailyKm * daysPerYear;

  // Assumes vehicle was used for past 1 year (can be adjusted)
  return Math.round(estimatedYearly);
}

/**
 * Execute ownership transfer
 * Requirements:
 * 1. Verification must be approved
 * 2. Vehicle must be active
 * 3. Service center must be active
 * 4. Branch must be active
 * 5. Member performing transfer must be active
 */
async function executeTransfer(data) {
  const {
    vehicle_id,
    to_user_id,
    from_user_id,
    service_center_id,
    branch_id,
    verification_id,
    performed_by_member_id,
    performed_by_user_id,
    transfer_notes = ''
  } = data;

  // Start transaction
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Prevent concurrent transfer races on the same vehicle.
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

    const { rows: openDisputes } = await client.query(
      `SELECT id
       FROM vehicle_disputes
       WHERE vehicle_id = $1
         AND status IN ('open', 'investigating')
       LIMIT 1`,
      [vehicle_id]
    );
    if (openDisputes.length) {
      throw new Error('Transfer blocked due to active dispute');
    }

    // Validate preconditions while vehicle row is locked.
    await validateTransferPreconditions(vehicle_id, to_user_id, service_center_id, branch_id);

    // Check verification is approved and bound to this vehicle.
    const verification = await verificationModel.getVerificationById(verification_id);
    if (!verification || verification.verification_status !== 'approved') {
      throw new Error('Verification not approved');
    }
    if (String(verification.vehicle_id) !== String(vehicle_id)) {
      throw new Error('Verification does not belong to this vehicle');
    }
    if (String(verification.branch_id) !== String(branch_id)) {
      throw new Error('Verification branch mismatch');
    }

    // Check member is active and within the verified branch/scope.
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

    // 1. Close previous ownership
    await client.query(
      'UPDATE vehicle_ownership_history SET end_date = now() WHERE vehicle_id = $1 AND end_date IS NULL',
      [vehicle_id]
    );

    // 2. Create new ownership history
    const { rows: newOwnership } = await client.query(
      `INSERT INTO vehicle_ownership_history 
        (vehicle_id, owner_id, start_date, created_by, transfer_reason, notes)
       VALUES ($1, $2, now(), $3, 'transfer', $4)
       RETURNING *`,
      [vehicle_id, to_user_id, performed_by_user_id, transfer_notes]
    );

    // 3. Update vehicle current owner
    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, updated_at = now() WHERE id = $2',
      [to_user_id, vehicle_id]
    );

    // 4. Create transfer log
    const { rows: transferLog } = await client.query(
      `INSERT INTO vehicle_transfer_logs 
        (vehicle_id, from_user_id, to_user_id, service_center_id, branch_id, verified_by_member_id, verification_id, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [vehicle_id, fromUserId, to_user_id, service_center_id, branch_id, performed_by_member_id, verification_id, transfer_notes]
    );

    // 5. Create audit log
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

/**
 * Reverse ownership transfer (admin only)
 * Uses ownership history to restore previous owner
 */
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

    // Get the previous ownership record (before current)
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

    // Close current ownership
    await client.query(
      'UPDATE vehicle_ownership_history SET end_date = now() WHERE vehicle_id = $1 AND end_date IS NULL',
      [vehicleId]
    );

    // Reopen or create ownership for previous owner
    const { rows: restoredOwnership } = await client.query(
      `INSERT INTO vehicle_ownership_history 
        (vehicle_id, owner_id, start_date, created_by, transfer_reason, notes)
       VALUES ($1, $2, now(), $3, 'transfer_reversed', $4)
       RETURNING *`,
      [vehicleId, previousOwnerId, adminId, reason]
    );

    // Update vehicle current owner
    await client.query(
      'UPDATE vehicles SET current_owner_id = $1, updated_at = now() WHERE id = $2',
      [previousOwnerId, vehicleId]
    );

    // Create audit log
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
  initiateTransferVerification,
  executeTransfer,
  reverseTransfer,
  estimateMileageFromDailyUsage,
  validateTransferPreconditions
};
