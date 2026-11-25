const serviceModel = require('../models/service.model');
const vehicleModel = require('../models/vehicle.model');
const { pool }     = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');
const { isPrivileged } = require('../utils/roles');

function emitServiceUpdate(req, eventType, record) {
  const io = req.app.get('io');
  if (!io) return;
  io.to('admin:feed').emit('service-update', { type: eventType, record });
  if (record?.vehicle_id) io.to(`vehicle:${record.vehicle_id}`).emit('service-update', { type: eventType, record });
  const ownerId = record?.vehicle?.owner_id || record?.current_owner_id || record?.owner_id;
  if (ownerId) io.to(`user:${ownerId}`).emit('service-update', { type: eventType, record });
}

async function create(req, res, next) {
  try {
    const payload = { ...req.body, performed_by: req.user.id };
    if (req.params?.vehicleId) payload.vehicle_id = req.params.vehicleId;
    const vehicle = await vehicleModel.getVehicleById(payload.vehicle_id);
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found' });
    const vehicleOwner = vehicle.current_owner_id || vehicle.owner_id;
    if (!isPrivileged(req.user?.role) && String(vehicleOwner) !== String(req.user.id))
      return res.status(403).json({ message: 'Forbidden' });

    if (!payload.service_type || !String(payload.service_type).trim()) {
      return res.status(400).json({ message: 'Service type is required' });
    }
    if (!payload.parts_replaced || !String(payload.parts_replaced).trim()) {
      return res.status(400).json({ message: 'Parts replaced or repaired details are required' });
    }

    const [hasServiceCenterId, hasBranchId, hasMembersTable, hasOwnerUserId] = await Promise.all([
      hasColumn('service_records', 'service_center_id'),
      hasColumn('service_records', 'branch_id'),
      hasTable('service_center_members'),
      hasColumn('service_centers', 'owner_user_id')
    ]);

    if (hasMembersTable && (hasServiceCenterId || hasBranchId)) {
      const { rows: memberships } = await pool.query(
        `SELECT service_center_id, branch_id, status
         FROM service_center_members
         WHERE user_id = $1
         ORDER BY joined_at ASC, created_at ASC
         LIMIT 1`,
        [req.user.id]
      );
      const membership = memberships[0];
      if (membership) {
        if (hasServiceCenterId) payload.service_center_id = payload.service_center_id || membership.service_center_id;
        if (hasBranchId) payload.branch_id = payload.branch_id || membership.branch_id;
      }
    }

    if (!payload.service_center_id && hasServiceCenterId) {
      if (hasOwnerUserId) {
        const { rows } = await pool.query(
          `SELECT id FROM service_centers WHERE owner_user_id = $1 ORDER BY created_at ASC LIMIT 1`,
          [req.user.id]
        );
        if (rows[0]?.id) payload.service_center_id = rows[0].id;
      }
    }

    if (!payload.branch_id && hasBranchId && payload.service_center_id) {
      try {
        const { rows } = await pool.query(
          `SELECT id FROM service_center_branches WHERE service_center_id = $1 LIMIT 1`,
          [payload.service_center_id]
        );
        if (rows[0]?.id) payload.branch_id = rows[0].id;
      } catch {}
    }

    payload.notes = payload.notes || payload.technician_notes || null;
    const rec = await serviceModel.createServiceRecord(payload);
    if (payload.mileage && parseInt(payload.mileage, 10) > (vehicle.mileage || 0))
      await pool.query('UPDATE vehicles SET mileage=$1 WHERE id=$2',
        [parseInt(payload.mileage, 10), vehicle.id]);

    const techName = payload.technician_name || payload.member_name || null;
    const techMemberId = payload.member_id || (Array.isArray(payload.assigned_members) && payload.assigned_members[0]?.member_id) || null;
    if (techName || techMemberId) {
      try {
        await serviceModel.assignTechnicianToRecord(rec.id, {
          memberId: techMemberId,
          technicianName: techName,
          serviceCenterId: rec.service_center_id || payload.service_center_id
        });
      } catch (assignErr) {
        console.warn('[service.controller] Could not assign technician on create:', assignErr.message);
      }
    }

    const fullRecord = (await serviceModel.getServiceById(rec.id)) || rec;
    emitServiceUpdate(req, 'created', fullRecord);
    res.status(201).json({ service: fullRecord });
  } catch (err) { next(err); }
}

async function getAll(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(100, parseInt(req.query.limit) || 20);
    const offset = (page - 1) * limit;
    const vehicleId = req.params?.vehicleId || req.query.vehicleId;
    
    let result;
    if (vehicleId) {
      result = await serviceModel.listServiceRecords(vehicleId, limit, offset);
    } else if (isPrivileged(req.user?.role)) {
      result = await serviceModel.listAllServiceRecords(limit, offset);
    } else {
      result = await serviceModel.listByUser(req.user.id, limit, offset);
    }
    res.json({
      records: result.records,
      total: result.total,
      page: page,
      limit: limit,
      totalPages: Math.ceil(result.total / limit)
    });
  } catch (err) { next(err); }
}

async function getByUser(req, res, next) {
  try {
    const { userId } = req.params;
    if (!isPrivileged(req.user?.role) && String(req.user.id) !== String(userId))
      return res.status(403).json({ message: 'Forbidden' });
    const page   = Math.max(1, parseInt(req.query.page  || '1',  10));
    const limit  = Math.min(100, parseInt(req.query.limit || '20', 10));
    const offset = (page - 1) * limit;
    const result = await serviceModel.listByUser(userId, limit, offset);
    res.json({
      records: result.records,
      total: result.total,
      page: page,
      limit: limit,
      totalPages: Math.ceil(result.total / limit)
    });
  } catch (err) { next(err); }
}

async function getById(req, res, next) {
  try {
    const rec = await serviceModel.getServiceById(req.params.id);
    if (!rec) return res.status(404).json({ message: 'Not found' });
    res.json({ service: rec });
  } catch (err) { next(err); }
}

async function update(req, res, next) {
  try {
    if (req.body.service_type !== undefined && !String(req.body.service_type).trim()) {
      return res.status(400).json({ message: 'Service type cannot be empty' });
    }
    if (req.body.parts_replaced !== undefined && !String(req.body.parts_replaced).trim()) {
      return res.status(400).json({ message: 'Parts replaced or repaired details cannot be empty' });
    }

    const updated = await serviceModel.updateServiceRecord(req.params.id, req.body);
    if (!updated) return res.status(404).json({ message: 'Service record not found' });

    const techName = req.body.technician_name !== undefined ? req.body.technician_name : (req.body.member_name || null);
    const techMemberId = req.body.member_id || (Array.isArray(req.body.assigned_members) && req.body.assigned_members[0]?.member_id) || null;
    if (techName !== null || techMemberId) {
      try {
        await serviceModel.assignTechnicianToRecord(req.params.id, {
          memberId: techMemberId,
          technicianName: techName,
          serviceCenterId: updated.service_center_id
        });
      } catch (assignErr) {
        console.warn('[service.controller] Could not assign technician on update:', assignErr.message);
      }
    }

    const fullRecord = (await serviceModel.getServiceById(req.params.id)) || updated;
    emitServiceUpdate(req, 'updated', fullRecord);
    res.json({ service: fullRecord });
  } catch (err) { next(err); }
}

async function assignTechnician(req, res, next) {
  try {
    const { id } = req.params;
    const { member_id, member_ids, technician_name, member_name } = req.body;
    const targetName = technician_name || member_name || null;
    const targetMemberId = member_id || (Array.isArray(member_ids) && member_ids[0]) || null;

    const rec = await serviceModel.getServiceById(id);
    if (!rec) return res.status(404).json({ message: 'Service record not found' });

    await serviceModel.assignTechnicianToRecord(id, {
      memberId: targetMemberId,
      technicianName: targetName,
      serviceCenterId: rec.service_center_id
    });

    const updated = await serviceModel.getServiceById(id);
    emitServiceUpdate(req, 'updated', updated);
    res.json({ ok: true, success: true, service: updated });
  } catch (err) { next(err); }
}

async function remove(req, res, next) {
  try {
    const removed = await serviceModel.deleteServiceRecord(req.params.id);
    emitServiceUpdate(req, 'deleted', removed || { id: req.params.id });
    res.json({ ok: true });
  } catch (err) { next(err); }
}

async function uploadInvoice(req, res, next) {
  try {
    const { id } = req.params;
    if (!req.file) return res.status(400).json({ message: 'Invoice file required' });
    const file = req.file;
    const url = `/uploads/${file.filename}`;

    const rec = await serviceModel.getServiceById(id);
    if (!rec) return res.status(404).json({ message: 'Service record not found' });

    const hasInvoiceUrl = await hasColumn('service_records', 'invoice_url');
    if (hasInvoiceUrl) {
      await pool.query('UPDATE service_records SET invoice_url = $1, updated_at = now() WHERE id = $2', [url, id]);
    }

    const updated = await serviceModel.getServiceById(id);
    emitServiceUpdate(req, 'updated', updated);
    res.json({ ok: true, success: true, invoice_url: url, service: updated });
  } catch (err) { next(err); }
}

module.exports = { create, getAll, getByUser, getById, update, remove, uploadInvoice, assignTechnician };
