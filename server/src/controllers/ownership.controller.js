const verificationModel = require('../models/verification.model');
const ownershipModel = require('../models/ownership.model');
const transferLogModel = require('../models/transferLog.model');
const ownershipTransferService = require('../services/ownershipTransfer.service');
const memberModel = require('../models/member.model');
const vehicleModel = require('../models/vehicle.model');

const resolveVehicleId = async (idOrVin) => {
  const isUUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(idOrVin);
  if (isUUID) return idOrVin;
  
  const vehicle = await vehicleModel.getVehicleByVin(idOrVin);
  if (!vehicle) throw new Error(`Vehicle not found for VIN: ${idOrVin}`);
  return vehicle.id;
};

exports.initiateVerification = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { branch_id, daily_km, frequency, other_details } = req.body;

    if (!branch_id) {
      return res.status(400).json({ error: 'branch_id required' });
    }

    const vehicleId = await resolveVehicleId(rawVehicleId);

    const verification = await ownershipTransferService.initiateTransferVerification({
      vehicle_id: vehicleId,
      requested_by_user_id: req.user.id,
      branch_id,
      daily_km: daily_km || null,
      frequency: frequency || 'daily',
      other_details: other_details || ''
    });

    res.status(201).json({
      success: true,
      message: 'Verification initiated',
      verification
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

exports.getVerification = async (req, res) => {
  try {
    const { verificationId } = req.params;
    const verification = await verificationModel.getVerificationById(verificationId);

    if (!verification) {
      return res.status(404).json({ error: 'Verification not found' });
    }

    res.json({ success: true, verification });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * GET /api/vehicles/:vehicleId/verification-history
 * Get verification history for vehicle
 */
exports.getVerificationHistory = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { limit = 50, offset = 0 } = req.query;

    const vehicleId = await resolveVehicleId(rawVehicleId);
    const result = await verificationModel.getVerificationHistory(vehicleId, limit, offset);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * POST /api/verification/:verificationId/approve
 * Approve verification (service center member only)
 */
exports.approveVerification = async (req, res) => {
  try {
    const { verificationId } = req.params;
    const { notes } = req.body;

    if (!req.user.member_id) {
      return res.status(403).json({ error: 'Not authorized as service center member' });
    }

    const currentVerification = await verificationModel.getVerificationById(verificationId);
    if (!currentVerification) return res.status(404).json({ error: 'Verification not found' });
    const member = await memberModel.getMemberById(req.user.member_id);
    if (!member || member.status !== 'active') {
      return res.status(403).json({ error: 'Active service center member required' });
    }
    if (String(member.branch_id) !== String(currentVerification.branch_id)) {
      return res.status(400).json({ error: 'Verification must be approved by a member of the same branch' });
    }

    const verification = await verificationModel.approveVerification(
      verificationId,
      req.user.member_id,
      notes || ''
    );

    res.json({
      success: true,
      message: 'Verification approved',
      verification
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * POST /api/verification/:verificationId/reject
 * Reject verification (service center member only)
 */
exports.rejectVerification = async (req, res) => {
  try {
    const { verificationId } = req.params;
    const { notes } = req.body;

    if (!req.user.member_id) {
      return res.status(403).json({ error: 'Not authorized as service center member' });
    }

    const currentVerification = await verificationModel.getVerificationById(verificationId);
    if (!currentVerification) return res.status(404).json({ error: 'Verification not found' });
    const member = await memberModel.getMemberById(req.user.member_id);
    if (!member || member.status !== 'active') {
      return res.status(403).json({ error: 'Active service center member required' });
    }
    if (String(member.branch_id) !== String(currentVerification.branch_id)) {
      return res.status(400).json({ error: 'Verification must be reviewed by a member of the same branch' });
    }

    const verification = await verificationModel.rejectVerification(
      verificationId,
      req.user.member_id,
      notes || ''
    );

    res.json({
      success: true,
      message: 'Verification rejected',
      verification
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * GET /api/branch/:branchId/pending-verifications
 * Get pending verifications for branch (service center staff)
 */
exports.getPendingVerificationsForBranch = async (req, res) => {
  try {
    const { branchId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await verificationModel.getPendingVerificationsForBranch(branchId, limit, offset);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

// ============ OWNERSHIP TRANSFER ENDPOINTS ============

/**
 * POST /api/vehicles/:vehicleId/transfer
 * Execute ownership transfer
 * Requires approved verification
 */
exports.executeTransfer = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { to_user_id, verification_id, transfer_notes } = req.body;

    if (!to_user_id || !verification_id) {
      return res.status(400).json({ error: 'to_user_id and verification_id required' });
    }

    if (!req.user.member_id) {
      return res.status(403).json({ error: 'Not authorized as service center member' });
    }

    const vehicleId = await resolveVehicleId(rawVehicleId);

    const result = await ownershipTransferService.executeTransfer({
      vehicle_id: vehicleId,
      to_user_id,
      from_user_id: req.body.from_user_id,
      service_center_id: req.user.service_center_id,
      branch_id: req.user.branch_id,
      verification_id,
      performed_by_member_id: req.user.member_id,
      performed_by_user_id: req.user.id,
      transfer_notes: transfer_notes || ''
    });

    res.status(201).json({
      success: true,
      message: 'Transfer executed successfully',
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * GET /api/vehicles/:vehicleId/ownership-history
 * Get ownership history for vehicle
 */
exports.getOwnershipHistory = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { limit = 50, offset = 0 } = req.query;

    const vehicleId = await resolveVehicleId(rawVehicleId);
    const result = await ownershipModel.getOwnershipHistory(vehicleId, limit, offset);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * GET /api/vehicles/:vehicleId/transfer-logs
 * Get transfer logs for vehicle
 */
exports.getTransferLogs = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { limit = 50, offset = 0 } = req.query;

    const vehicleId = await resolveVehicleId(rawVehicleId);
    const result = await transferLogModel.getTransferHistoryForVehicle(vehicleId, limit, offset);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * GET /api/users/:userId/transfer-history
 * Get transfer history for user (incoming and outgoing)
 */
exports.getUserTransferHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await transferLogModel.getTransferHistoryForUser(userId, limit, offset);
    res.json({ success: true, ...result });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

/**
 * POST /api/admin/vehicles/:vehicleId/reverse-transfer
 * Reverse ownership transfer (admin only)
 */
exports.reverseTransfer = async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const rawVehicleId = req.params.vehicleId;
    const { reason } = req.body;

    const vehicleId = await resolveVehicleId(rawVehicleId);

    const result = await ownershipTransferService.reverseTransfer(
      vehicleId,
      req.user.id,
      reason || 'Admin reversal'
    );

    res.json({
      success: true,
      message: 'Transfer reversed successfully',
      ...result
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

module.exports = exports;
