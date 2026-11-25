const ownershipModel = require('../models/ownership.model');
const transferLogModel = require('../models/transferLog.model');
const ownershipTransferService = require('../services/ownershipTransfer.service');
const vehicleModel = require('../models/vehicle.model');

const resolveVehicleId = async (idOrVin) => {
  const isUUID = /^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/.test(idOrVin);
  if (isUUID) return idOrVin;
  
  const vehicle = await vehicleModel.getVehicleByVin(idOrVin);
  if (!vehicle) throw new Error(`Vehicle not found for VIN: ${idOrVin}`);
  return vehicle.id;
};

exports.executeTransfer = async (req, res) => {
  try {
    const rawVehicleId = req.params.vehicleId;
    const { to_user_id, transfer_notes } = req.body;

    if (!to_user_id) {
      return res.status(400).json({ error: 'to_user_id required' });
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
