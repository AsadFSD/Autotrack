const { pool } = require('../config/db');
const vehicleModel = require('../models/vehicle.model');
const transferService = require('../services/transferService');
const userModel = require('../models/user.model');
const { getIO } = require('../socket');
const { createAndEmitNotification } = require('./notification.controller');
const { sendEmail } = require('../utils/email');
const emailTemplates = require('../utils/emailTemplates');

async function create(req, res, next) {
  try {
    const allowedRoles = ['service_center'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      return res.status(403).json({ 
        success: false,
        error: 'Only service center role can add cars' 
      });
    }
    
    let { make, model, year, owner_id, owner_username, username } = req.body;
    if (!make || !model || !year) {
      return res.status(400).json({
        success: false,
        error: 'Make, model, and year are required'
      });
    }
    
    let targetOwnerId = owner_id;
    const rawCandidate = (owner_username || username || owner_id || '').toString().trim();
    const candidateUsername = rawCandidate.replace(/^@/, '');
    if (candidateUsername) {
      let userByUname = await userModel.getUserByUsername(candidateUsername);
      if (!userByUname) {
        userByUname = await userModel.getUserByEmail(candidateUsername);
      }
      if (!userByUname && candidateUsername.match(/^[0-9a-f]{8}-[0-9a-f]{4}/i)) {
        userByUname = await userModel.getUserById(candidateUsername);
      }
      if (userByUname) {
        targetOwnerId = userByUname.id;
      }
    }
    
    if (!targetOwnerId) {
      return res.status(400).json({
        success: false,
        error: 'Customer username or owner ID is required'
      });
    }
    req.body.owner_id = targetOwnerId;
    
    const vehicle = await vehicleModel.createVehicle(req.body);
    
    try {
      const io = getIO();
      
      io.to('admin:feed').emit('vehicle:created', {
        vehicle,
        timestamp: new Date(),
        createdBy: req.user.id
      });
      
      const ownerId = vehicle.current_owner_id || vehicle.owner_id || req.body.owner_id;
      if (ownerId) {
        io.to(`user:${ownerId}`).emit('vehicle:created', {
          vehicle,
          timestamp: new Date(),
          createdBy: req.user.id
        });
      }
    } catch (socketErr) { if (socketErr) undefined; }
    
    res.status(201).json({ success: true, data: vehicle });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'VIN already exists' });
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
    
    if (req.query.vin) {
      const vehicle = await vehicleModel.getVehicleByVin(req.query.vin);
      result = vehicle ? { vehicles: [vehicle], total: 1 } : { vehicles: [], total: 0 };
    }
    
    else if (req.query.license_plate) {
      const vehicle = await vehicleModel.getVehicleByLicensePlate(req.query.license_plate);
      result = vehicle ? { vehicles: [vehicle], total: 1 } : { vehicles: [], total: 0 };
    }
    
    else if (req.query.owner_id || req.query.owner_username) {
      const userRole = String(req.user.role || '').toLowerCase();
      const isStaffOrAdmin = ['admin', 'super_admin', 'service_center'].includes(userRole);

      let targetOwnerId = req.query.owner_id;
      const targetUsername = req.query.owner_username || (targetOwnerId && !/^[0-9a-fA-F-]{36}$/.test(targetOwnerId) ? targetOwnerId : null);
      if (targetUsername) {
        const clean = targetUsername.trim().replace(/^@/, '');
        const u = await userModel.getUserByUsername(clean);
        if (!u) {
          return res.json({
            success: true,
            data: [],
            total: 0,
            page,
            limit,
            totalPages: 0
          });
        }
        targetOwnerId = u.id;
      }

      const isSelf = targetOwnerId && String(targetOwnerId) === String(req.user.id);
      if (!isStaffOrAdmin && !isSelf) {
        return res.status(403).json({ 
          success: false, 
          error: 'You can only view vehicles registered to your own account' 
        });
      }

      const filters = {};
      if (req.query.make) filters.make = req.query.make;
      if (req.query.status) filters.status = req.query.status;
      result = await vehicleModel.listVehiclesByOwner(targetOwnerId, limit, offset, filters);
    } 
    
    else if (['admin', 'service_center'].includes(String(req.user.role || '').toLowerCase())) {
      const filters = {};
      if (req.query.make) filters.make = req.query.make;
      if (req.query.status) filters.status = req.query.status;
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
    
    const allowedRoles = ['admin', 'service_center'];
    if (!allowedRoles.includes(String(req.user.role || '').toLowerCase())) {
      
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
    if (!['admin', 'service_center'].includes(String(req.user.role || '').toLowerCase()))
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
    
    if (!to_user_id) {
      return res.status(400).json({ success: false, error: 'to_user_id is required' });
    }
    if (!req.params.id) {
      return res.status(400).json({ success: false, error: 'vehicle_id is required' });
    }

    const vehicle = await vehicleModel.getVehicleById(req.params.id);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }

    const userRole = String(req.user.role || '').toLowerCase();
    const isOwnerOfVehicle = String(vehicle.current_owner_id) === String(req.user.id) || String(vehicle.owner_id) === String(req.user.id);
    const isStaffOrAdmin = ['admin', 'super_admin', 'service_center'].includes(userRole);

    if (!isOwnerOfVehicle && !isStaffOrAdmin) {
      return res.status(403).json({ 
        success: false, 
        error: 'You do not have permission to transfer this vehicle. Only the vehicle owner or authorized administrators can transfer ownership.' 
      });
    }

    const recipient = await userModel.getUserById(to_user_id);
    if (!recipient) {
      return res.status(404).json({ success: false, error: 'Recipient user not found' });
    }

    const result = await vehicleModel.transferOwnership(req.params.id, to_user_id, req.user.id, transfer_reason);

    try {
      const io = getIO();
      
      io.to('admin:feed').emit('vehicle:transferred', {
        vehicleId: req.params.id,
        from: vehicle.current_owner_id,
        to: to_user_id,
        timestamp: new Date(),
        transferredBy: req.user.id
      });
      
      const fromId = vehicle.current_owner_id || vehicle.owner_id;
      if (fromId) io.to(`user:${fromId}`).emit('vehicle:transferred', { vehicleId: req.params.id, from: fromId, to: to_user_id });
      io.to(`user:${to_user_id}`).emit('vehicle:transferred', { vehicleId: req.params.id, from: fromId, to: to_user_id });
    } catch (socketErr) { if (socketErr) undefined; }

    setImmediate(async () => {
      try {
        const frontendUrl = process.env.FRONTEND_URL;
        const fromId = vehicle.current_owner_id || vehicle.owner_id;
        const vehicleTitle = `${vehicle.year || ''} ${vehicle.make} ${vehicle.model}`.trim();

        await createAndEmitNotification(
          to_user_id,
          'transfer_completed',
          {
            title: 'Vehicle Transferred to You',
            message: `You are now the registered owner of ${vehicleTitle} (${vehicle.license_plate || vehicle.vin}).`,
            action_url: `/dashboard/vehicles/${req.params.id}`,
            link: `/dashboard/vehicles/${req.params.id}`,
            vehicle_id: req.params.id
          },
          req
        );

        if (recipient.email) {
          const tmpl = emailTemplates.transferCompletedTemplate({
            recipientName: recipient.first_name || recipient.name || 'there',
            vehicleName: vehicleTitle,
            licensePlate: vehicle.license_plate || 'N/A',
            vin: vehicle.vin || 'N/A',
            message: `You are now the registered owner of ${vehicleTitle}. It is now available in your garage.`,
            actionUrl: `${frontendUrl}/dashboard/vehicles/${req.params.id}`
          });
          await sendEmail(recipient.email, tmpl.subject, tmpl.subject, tmpl.html, {
            type: 'transfer_notifications',
            userId: to_user_id
          });
        }

        if (fromId && String(fromId) !== String(to_user_id)) {
          await createAndEmitNotification(
            fromId,
            'transfer_completed',
            {
              title: 'Vehicle Ownership Transferred',
              message: `Ownership of ${vehicleTitle} (${vehicle.license_plate || vehicle.vin}) has been transferred to ${recipient.name || recipient.email}.`,
              action_url: '/dashboard/vehicles',
              link: '/dashboard/vehicles',
              vehicle_id: req.params.id
            },
            req
          );
        }
      } catch (notifErr) {
        console.error('[vehicle] Error dispatching transfer notifications:', notifErr.message);
      }
    });

    res.json({
      success: true,
      data: result,
      message: 'Vehicle transferred successfully'
    });
  } catch (err) { next(err); }
}

async function initiateTransfer(req, res, next) {
  try {
    const { transferType, recipientEmail, recipientId, recipientName, transferReason } = req.body;
    const vehicleId = req.params.id;
    const currentUserId = req.user.id;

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

        if (result.toUserId) {
          io.to(`user:${result.toUserId}`).emit('transfer:pending', {
            transferId: result.id,
            vehicleId,
            vehicleName: `${vehicle.make} ${vehicle.model}`,
            fromUser: result.fromUserId
          });
        }
      } catch (socketErr) { if (socketErr) undefined; }

      setImmediate(async () => {
        try {
          const frontendUrl = process.env.FRONTEND_URL;
          const senderName = req.user?.name || req.user?.username || 'A vehicle owner';
          const vehicleTitle = `${vehicle.year || ''} ${vehicle.make} ${vehicle.model}`.trim();

          if (transferType === 'registered' && result.toUserId) {
            await createAndEmitNotification(
              result.toUserId,
              'transfer_initiated',
              {
                title: 'Vehicle Transfer Request',
                message: `${senderName} wants to transfer ownership of ${vehicleTitle} (${vehicle.license_plate || vehicle.vin}) to you.`,
                action_url: '/dashboard/vehicles/transfer?tab=pending',
                link: '/dashboard/vehicles/transfer?tab=pending',
                transfer_id: result.id,
                vehicle_id: vehicleId,
                from_user_id: currentUserId,
                vehicle_make: vehicle.make,
                vehicle_model: vehicle.model,
                license_plate: vehicle.license_plate
              },
              req
            );

            const recipientUser = await userModel.getUserById(result.toUserId);
            const targetEmail = recipientUser?.email || result.toUserEmail;
            if (targetEmail) {
              const tmpl = emailTemplates.transferRequestTemplate({
                recipientName: recipientUser?.first_name || recipientUser?.name || 'there',
                senderName,
                vehicleName: vehicleTitle,
                licensePlate: vehicle.license_plate || 'Not registered',
                vin: vehicle.vin || 'N/A',
                transferReason: transferReason || 'Private ownership transfer',
                actionUrl: `${frontendUrl}/dashboard/vehicles/transfer?tab=pending`,
                isUnregistered: false
              });
              await sendEmail(targetEmail, tmpl.subject, tmpl.subject, tmpl.html, {
                type: 'transfer_notifications',
                userId: result.toUserId
              });
            }
          } else if (result.toUserEmail) {
            const tmpl = emailTemplates.transferRequestTemplate({
              recipientName: recipientName || 'there',
              senderName,
              vehicleName: vehicleTitle,
              licensePlate: vehicle.license_plate || 'Not registered',
              vin: vehicle.vin || 'N/A',
              transferReason: transferReason || 'Private ownership transfer',
              actionUrl: `${frontendUrl}/register?redirect=/dashboard/vehicles/transfer?tab=pending`,
              isUnregistered: true
            });
            await sendEmail(result.toUserEmail, tmpl.subject, tmpl.subject, tmpl.html, {
              type: 'transfer_notifications'
            });
          }
        } catch (dispatchErr) {
          console.error('[vehicle] Error dispatching transfer request notification/email:', dispatchErr.message);
        }
      });

      res.json({
        success: true,
        data: result,
        message: `Transfer initiated. ${transferType === 'registered' ? 'Recipient has been notified.' : 'Invitation email sent to recipient.'}`
      });
    } catch (transferErr) {
      next(transferErr);
    }
  } catch (err) {
    next(err);
  }
}

async function acceptTransfer(req, res, next) {
  try {
    const transferId = req.body.transferId || req.params.transferId || req.params.id;
    const recipientUserId = req.user.id;

    if (!transferId) {
      return res.status(400).json({ 
        success: false, 
        error: 'transferId is required' 
      });
    }

    try {
      const result = await transferService.acceptTransfer(transferId, recipientUserId);

      try {
        const io = getIO();
        io.to('admin:feed').emit('transfer:accepted', {
          transferId,
          vehicleId: result.vehicleId,
          from: result.fromUserId,
          to: result.toUserId,
          timestamp: new Date()
        });
      } catch (socketErr) { if (socketErr) undefined; }

      setImmediate(async () => {
        try {
          const frontendUrl = process.env.FRONTEND_URL;
          const vehicle = await vehicleModel.getVehicleById(result.vehicleId);
          const vehicleTitle = vehicle ? `${vehicle.year || ''} ${vehicle.make} ${vehicle.model}`.trim() : 'Vehicle';
          const recipientName = req.user?.name || req.user?.username || 'The recipient';

          if (result.fromUserId) {
            await createAndEmitNotification(
              result.fromUserId,
              'transfer_completed',
              {
                title: 'Vehicle Transfer Accepted',
                message: `${recipientName} has accepted ownership of ${vehicleTitle} (${vehicle?.license_plate || vehicle?.vin || ''}). Ownership has been transferred.`,
                action_url: '/dashboard/vehicles',
                link: '/dashboard/vehicles',
                transfer_id: transferId,
                vehicle_id: result.vehicleId
              },
              req
            );

            const prevOwner = await userModel.getUserById(result.fromUserId);
            if (prevOwner?.email) {
              const tmpl = emailTemplates.transferCompletedTemplate({
                recipientName: prevOwner.first_name || prevOwner.name || 'there',
                vehicleName: vehicleTitle,
                licensePlate: vehicle?.license_plate || 'N/A',
                vin: vehicle?.vin || 'N/A',
                message: `Your ownership transfer of ${vehicleTitle} was accepted by ${recipientName}. Ownership records have been updated.`,
                actionUrl: `${frontendUrl}/dashboard/vehicles`
              });
              await sendEmail(prevOwner.email, tmpl.subject, tmpl.subject, tmpl.html, {
                type: 'transfer_notifications',
                userId: result.fromUserId
              });
            }
          }

          await createAndEmitNotification(
            recipientUserId,
            'transfer_completed',
            {
              title: 'Vehicle Transfer Completed',
              message: `You are now the registered owner of ${vehicleTitle} (${vehicle?.license_plate || vehicle?.vin || ''}). It is now available in your garage.`,
              action_url: `/dashboard/vehicles/${result.vehicleId}`,
              link: `/dashboard/vehicles/${result.vehicleId}`,
              transfer_id: transferId,
              vehicle_id: result.vehicleId
            },
            req
          );

          if (req.user?.email) {
            const tmpl = emailTemplates.transferCompletedTemplate({
              recipientName: req.user?.first_name || req.user?.name || 'there',
              vehicleName: vehicleTitle,
              licensePlate: vehicle?.license_plate || 'N/A',
              vin: vehicle?.vin || 'N/A',
              message: `Ownership transfer completed! ${vehicleTitle} is now registered in your garage.`,
              actionUrl: `${frontendUrl}/dashboard/vehicles/${result.vehicleId}`
            });
            await sendEmail(req.user.email, tmpl.subject, tmpl.subject, tmpl.html, {
              type: 'transfer_notifications',
              userId: recipientUserId
            });
          }
        } catch (dispatchErr) {
          console.error('[vehicle] Error dispatching transfer accepted notifications:', dispatchErr.message);
        }
      });

      res.json({
        success: true,
        data: result,
        message: 'Vehicle transfer accepted successfully'
      });
    } catch (transferErr) {
      next(transferErr);
    }
  } catch (err) {
    next(err);
  }
}

async function rejectTransfer(req, res, next) {
  try {
    const transferId = req.body.transferId || req.params.transferId || req.params.id;
    const recipientUserId = req.user.id;

    if (!transferId) {
      return res.status(400).json({ 
        success: false, 
        error: 'transferId is required' 
      });
    }

    try {
      const result = await transferService.rejectTransfer(transferId, recipientUserId);

      setImmediate(async () => {
        try {
          if (result.fromUserId) {
            const recipientName = req.user?.name || req.user?.username || 'The recipient';
            await createAndEmitNotification(
              result.fromUserId,
              'system_alert',
              {
                title: 'Vehicle Transfer Declined',
                message: `${recipientName} declined the ownership transfer proposal for your vehicle.`,
                action_url: '/dashboard/vehicles/transfer',
                link: '/dashboard/vehicles/transfer',
                transfer_id: transferId,
                vehicle_id: result.vehicleId
              },
              req
            );
          }
        } catch {
        }
      });

      res.json({
        success: true,
        data: result,
        message: 'Transfer rejected'
      });
    } catch (transferErr) {
      next(transferErr);
    }
  } catch (err) {
    next(err);
  }
}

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

async function getTransferHistory(req, res, next) {
  try {
    const vehicleId = req.params.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;

    const vehicle = await vehicleModel.getVehicleById(vehicleId);
    if (!vehicle) {
      return res.status(404).json({ success: false, error: 'Vehicle not found' });
    }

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
