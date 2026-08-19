const { pool } = require('../config/db');
const vehicleModel = require('../models/vehicle.model');
const transferService = require('../services/transferService');
const userModel = require('../models/user.model');
const { getIO } = require('../socket');

async function create(req, res, next) {
  try {
    const allowedRoles = ['admin', 'service_center', 'service'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      return res.status(403).json({ 
        success: false,
        error: 'Only admin or service staff can create vehicles' 
      });
    }
    
    // Validate required fields
    const { make, model, year, owner_id } = req.body;
    if (!make || !model || !year) {
      return res.status(400).json({
        success: false,
        error: 'Make, model, and year are required'
      });
    }
    
    // For ADMIN/SERVICE, owner_id must be provided
    if (!owner_id) {
      return res.status(400).json({
        success: false,
        error: 'Owner ID is required'
      });
    }
    
    const vehicle = await vehicleModel.createVehicle(req.body);
    
    // Emit real-time event to all connected clients
    try {
      const io = getIO();
      // Emit to admin feed
      io.to('admin:feed').emit('vehicle:created', {
        vehicle,
        timestamp: new Date(),
        createdBy: req.user.id
      });
      // Also notify the owner user room if available so owner's dashboard updates in real-time
      const ownerId = vehicle.current_owner_id || vehicle.owner_id || req.body.owner_id;
      if (ownerId) {
        io.to(`user:${ownerId}`).emit('vehicle:created', {
          vehicle,
          timestamp: new Date(),
          createdBy: req.user.id
        });
      }
    } catch (socketErr) {
      console.error('Failed to emit socket event:', socketErr.message);
      // Don't fail the request if socket emit fails
    }
    
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) { 
    // Handle specific database errors
    if (err.message === 'VIN already exists') {
      return res.status(400).json({ 
        success: false,
        error: 'VIN already exists. Please enter a different VIN.' 
      });
    }
    next(err); 
  }
}

async function getAll(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    
    let result;
    
    // VIN-based exact search (priority over other filters)
    if (req.query.vin) {
      const vehicle = await vehicleModel.getVehicleByVin(req.query.vin);
      result = vehicle ? { vehicles: [vehicle], total: 1 } : { vehicles: [], total: 0 };
    }
    // Owner ID search (ADMIN/SERVICE_CENTER only)
    else if (req.query.owner_id) {
      const allowedRoles = ['admin', 'service_center', 'service'];
      if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
        return res.status(403).json({ 
          success: false,
          error: 'Only admin or service can search by owner_id' 
        });
      }
      const filters = {};
      if (req.query.make) filters.make = req.query.make;
      result = await vehicleModel.listVehiclesByOwner(req.query.owner_id, limit, offset, filters);
    } 
    // Admin and Service_center staff see all; Owner sees their own
    else if (['admin', 'service_center', 'service'].includes(String(req.user.role || '').toLowerCase())) {
      const filters = {};
      if (req.query.make) filters.make = req.query.make;
      result = await vehicleModel.listAllVehicles(limit, offset, filters);
    } else {
      result = await vehicleModel.listVehiclesForOwner(req.user.id, limit, offset);
    }
    
    res.json({
      success: true,
      data: result.vehicles,
      total: result.total,
      page: page,
      limit: limit,
      totalPages: Math.ceil(result.total / limit)
    });
  } catch (err) { next(err); }
}

async function getById(req, res, next) {
  try {
    const vehicle = await vehicleModel.getVehicleById(req.params.id);
    if (!vehicle) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    
    // ADMIN and SERVICE_CENTER can view any vehicle
    const allowedRoles = ['admin', 'service_center', 'service'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      // OWNER can only view their own vehicle
      if (String(vehicle.current_owner_id || vehicle.owner_id) !== String(req.user.id)) {
        return res.status(403).json({ success: false, error: 'Forbidden' });
      }
    }
    res.json({ success: true, data: vehicle });
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    const existing = await vehicleModel.getVehicleById(req.params.id);
    if (!existing) return res.status(404).json({ success: false, error: 'Vehicle not found' });
    if (!['admin', 'service_center', 'service'].includes(String(req.user.role || '').toLowerCase()))
      return res.status(403).json({ success: false, error: 'Users cannot edit vehicles directly' });
    if (req.body.vin !== undefined && req.body.vin !== existing.vin) {
      return res.status(400).json({ success: false, error: 'VIN is immutable after creation' });
    }
    if (String(req.user.role || '').toLowerCase() !== 'admin' && String(existing.created_by) !== String(req.user.id))
      return res.status(403).json({ success: false, error: 'Forbidden' });
    const updated = await vehicleModel.updateVehicle(req.params.id, req.body);
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    return res.status(405).json({ success: false, error: 'Vehicle deletion is disabled. Use status controls instead.' });
  } catch (err) { next(err); }
}

async function transferVehicle(req, res, next) {
  try {
    const { to_user_id, transfer_reason } = req.body;
    
    // Validation
    if (!to_user_id) {
      return res.status(400).json({ success: false, error: 'to_user_id is required' });
    }
    if (!req.params.id) {
      return res.status(400).json({ success: false, error: 'vehicle_id is required' });
    }

    // Authorization: Only ADMIN and SERVICE_CENTER can transfer vehicles
    const allowedRoles = ['admin', 'service_center', 'service'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      return res.status(403).json({ 
        success: false,
        error: 'Only admin or service can transfer vehicles' 
      });
    }

    // Vehicle exists check
    const vehicle = await vehicleModel.getVehicleById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }

    // ✅ Verify recipient exists before proceeding with transfer
    const recipient = await userModel.getUserById(to_user_id);
    if (!recipient) {
      return res.status(404).json({ success: false, error: 'Recipient user not found' });
    }


    // Verification check (column is verification_status, not status)
    const verification = await vehicleModel.checkVerificationStatus(req.params.id);
    if (verification && verification.verification_status !== 'approved') {
      return res.status(400).json({ 
        success: false,
        error: 'Vehicle verification must be approved before transfer' 
      });
    }

    // Perform transfer with audit logging
    const result = await vehicleModel.transferOwnership(req.params.id, to_user_id, req.user.id, transfer_reason);

    // Emit real-time event
    try {
      const io = getIO();
      // Admin feed
      io.to('admin:feed').emit('vehicle:transferred', {
        vehicleId: req.params.id,
        from: vehicle.current_owner_id,
        to: to_user_id,
        timestamp: new Date(),
        transferredBy: req.user.id
      });
      // Notify both old and new owners
      const fromId = vehicle.current_owner_id || vehicle.owner_id;
      if (fromId) io.to(`user:${fromId}`).emit('vehicle:transferred', { vehicleId: req.params.id, from: fromId, to: to_user_id });
      io.to(`user:${to_user_id}`).emit('vehicle:transferred', { vehicleId: req.params.id, from: fromId, to: to_user_id });
    } catch (socketErr) {
      console.error('Failed to emit socket event:', socketErr.message);
    }

    res.json({
      success: true,
      data: result,
      message: 'Vehicle transferred successfully'
    });
  } catch (err) { next(err); }
}

/**
 * Initiate vehicle transfer (owner endpoint)
 * Supports both registered and unregistered recipient transfers
 */
async function initiateTransfer(req, res, next) {
  try {
    const { transferType, recipientEmail, recipientId, recipientName, transferReason } = req.body;
    const vehicleId = req.params.id;
    const currentUserId = req.user.id;

    // Validate inputs
    if (!transferType || !['registered', 'unregistered'].includes(transferType)) {
      return res.status(400).json({ 
        success: false, 
        error: 'transferType must be "registered" or "unregistered"' 
      });
    }

    if (!recipientEmail) {
      return res.status(400).json({ 
        success: false, 
        error: 'recipientEmail is required' 
      });
    }

    if (transferType === 'registered' && !recipientId) {
      return res.status(400).json({ 
        success: false, 
        error: 'recipientId is required for registered transfers' 
      });
    }

    if (transferType === 'unregistered' && !recipientName) {
      return res.status(400).json({ 
        success: false, 
        error: 'recipientName is required for unregistered transfers' 
      });
    }

    // Verify vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }

    const currentOwnerId = vehicle.current_owner_id || vehicle.owner_id;
    if (String(currentOwnerId) !== String(currentUserId)) {
      return res.status(403).json({ 
        success: false, 
        error: 'You are not the owner of this vehicle' 
      });
    }

    let result;
    try {
      if (transferType === 'registered') {
        result = await transferService.initiateTransferToRegisteredUser(vehicleId, currentUserId, {
          recipientEmail,
          recipientId,
          transferReason
        });
      } else {
        result = await transferService.initiateTransferToUnregisteredOwner(vehicleId, currentUserId, {
          recipientEmail,
          recipientName,
          transferReason
        });
      }

      // Emit socket notification
      try {
        const io = getIO();
        io.to('admin:feed').emit('transfer:initiated', {
          transferType,
          vehicleId,
          from: currentUserId,
          to: result.toUserId || null,
          recipientEmail: result.toUserEmail,
          timestamp: new Date()
        });

        // Notify recipient if registered
        if (result.toUserId) {
          io.to(`user:${result.toUserId}`).emit('transfer:pending', {
            transferId: result.id,
            vehicleId,
            vehicleName: `${vehicle.make} ${vehicle.model}`,
            fromUser: result.fromUserId
          });
        }
      } catch (socketErr) {
        console.error('Socket emission failed:', socketErr.message);
      }

      res.json({
        success: true,
        data: result,
        message: `Transfer initiated. ${transferType === 'registered' ? 'Recipient has been notified.' : 'Invitation email sent to recipient.'}`
      });
    } catch (transferErr) {
      return res.status(400).json({
        success: false,
        error: transferErr.message
      });
    }
  } catch (err) { next(err); }
}

/**
 * Accept a pending vehicle transfer (recipient endpoint)
 */
async function acceptTransfer(req, res, next) {
  try {
    const { transferId } = req.body;
    const recipientUserId = req.user.id;

    if (!transferId) {
      return res.status(400).json({ 
        success: false, 
        error: 'transferId is required' 
      });
    }

    try {
      const result = await transferService.acceptTransfer(transferId, recipientUserId);

      // Emit confirmation events
      try {
        const io = getIO();
        io.to('admin:feed').emit('transfer:accepted', {
          transferId,
          vehicleId: result.vehicleId,
          from: result.fromUserId,
          to: result.toUserId,
          timestamp: new Date()
        });
      } catch (socketErr) {
        console.error('Socket emission failed:', socketErr.message);
      }

      res.json({
        success: true,
        data: result,
        message: 'Vehicle transfer accepted successfully'
      });
    } catch (transferErr) {
      return res.status(400).json({
        success: false,
        error: transferErr.message
      });
    }
  } catch (err) { next(err); }
}

/**
 * Reject a pending vehicle transfer (recipient endpoint)
 */
async function rejectTransfer(req, res, next) {
  try {
    const { transferId } = req.body;
    const recipientUserId = req.user.id;

    if (!transferId) {
      return res.status(400).json({ 
        success: false, 
        error: 'transferId is required' 
      });
    }

    try {
      const result = await transferService.rejectTransfer(transferId, recipientUserId);

      res.json({
        success: true,
        data: result,
        message: 'Transfer rejected'
      });
    } catch (transferErr) {
      return res.status(400).json({
        success: false,
        error: transferErr.message
      });
    }
  } catch (err) { next(err); }
}

/**
 * Get pending transfers for current user (recipient view)
 */
async function getPendingTransfers(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    const result = await transferService.getPendingTransfersForUser(req.user.id, limit, offset);

    res.json({
      success: true,
      data: result.transfers,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit)
    });
  } catch (err) { next(err); }
}

/**
 * Get transfer history for a vehicle
 */
async function getTransferHistory(req, res, next) {
  try {
    const vehicleId = req.params.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    // Verify vehicle exists and user has access
    const vehicle = await vehicleModel.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }

    // Owner can view their own vehicle history, admin can view all
    const currentOwnerId = vehicle.current_owner_id || vehicle.owner_id;
    if (String(req.user.role) !== 'admin' && String(currentOwnerId) !== String(req.user.id)) {
      return res.status(403).json({ success: false, error: 'Forbidden' });
    }

    const result = await transferService.getVehicleTransferHistory(vehicleId, limit, offset);

    res.json({
      success: true,
      data: result.transfers,
      total: result.total,
      page,
      limit,
      totalPages: Math.ceil(result.total / limit)
    });
  } catch (err) { next(err); }
}

/**
 * Cancel a pending vehicle transfer (sender endpoint)
 */
async function cancelTransfer(req, res, next) {
  try {
    const transferId = req.params.transferId || req.params.id || req.body.transferId;
    const currentUserId = req.user.id;

    if (!transferId) {
      return res.status(400).json({ success: false, error: 'transferId is required' });
    }

    const { rows } = await pool.query(
      `SELECT * FROM ownership_transfers WHERE id = $1`,
      [transferId]
    );

    if (!rows.length) {
      return res.status(404).json({ success: false, error: 'Transfer not found' });
    }

    const transfer = rows[0];
    if (String(transfer.from_user_id) !== String(currentUserId) && req.user.role !== 'admin') {
      return res.status(403).json({ success: false, error: 'You can only cancel transfers you initiated' });
    }

    if (transfer.status !== 'pending') {
      return res.status(400).json({ success: false, error: `Cannot cancel transfer with status: ${transfer.status}` });
    }

    await pool.query(
      `UPDATE ownership_transfers SET status = 'cancelled', updated_at = now() WHERE id = $1`,
      [transferId]
    );

    res.json({ success: true, message: 'Transfer cancelled successfully' });
  } catch (err) { next(err); }
}

/**
 * Claim pending transfers for a newly registered user by email
 */
async function claimPendingTransfers(req, res, next) {
  try {
    const userEmail = req.user.email;
    const userId = req.user.id;

    const { rows: pending } = await pool.query(
      `SELECT * FROM ownership_transfers WHERE to_user_email = $1 AND status = 'pending'`,
      [userEmail]
    );

    const claimed = [];
    for (const t of pending) {
      await pool.query(
        `UPDATE ownership_transfers SET to_user_id = $1 WHERE id = $2`,
        [userId, t.id]
      );
      claimed.push(t);
    }

    res.json({
      success: true,
      message: `Claimed ${claimed.length} pending transfers`,
      transfers: claimed
    });
  } catch (err) { next(err); }
}

/**
 * Get ownership history for a vehicle
 */
async function getOwnershipHistory(req, res, next) {
  try {
    const vehicleId = req.params.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    const vehicle = await vehicleModel.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, message: 'Vehicle not found' });
    }

    const { rows } = await pool.query(
      `SELECT oh.*, 
              (u.first_name || ' ' || u.last_name) as owner_name, u.email as owner_email
       FROM ownership_history oh
       LEFT JOIN users u ON oh.user_id = u.id
       WHERE oh.vehicle_id = $1
       ORDER BY oh.start_date DESC, oh.created_at DESC
       LIMIT $2 OFFSET $3`,
      [vehicleId, limit, offset]
    );
    const countRes = await pool.query('SELECT COUNT(*)::int as total FROM ownership_history WHERE vehicle_id = $1', [vehicleId]);

    res.json({
      success: true,
      ownership: rows,
      history: rows,
      total: countRes.rows[0]?.total || 0,
      page,
      limit
    });
  } catch (err) { next(err); }
}

module.exports = { 
  create, 
  getAll, 
  getById, 
  update, 
  remove, 
  deleteVehicle: remove,
  transferVehicle, 
  initiateTransfer, 
  acceptTransfer, 
  rejectTransfer, 
  cancelTransfer,
  claimPendingTransfers,
  getPendingTransfers, 
  getTransferHistory,
  getOwnershipHistory 
};
