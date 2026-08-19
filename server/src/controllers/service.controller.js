const serviceModel = require('../models/service.model');
const vehicleModel = require('../models/vehicle.model');
const { pool }     = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');

function isPrivileged(role) {
  const r = String(role || '').toUpperCase();
  return ['ADMIN','MECHANIC','SERVICE','SERVICE_CENTER'].includes(r);
}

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

    const [hasServiceCenterId, hasBranchId, hasMembersTable, hasOwnerUserId] = await Promise.all([
      hasColumn('service_records', 'service_center_id'),
      hasColumn('service_records', 'branch_id'),
      hasTable('service_center_members'),
      hasColumn('service_centers', 'owner_user_id')
    ]);

    // Auto-attach service context for service-center users in multi-city schema.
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

    if ((!payload.service_center_id && hasServiceCenterId) || (!payload.branch_id && hasBranchId)) {
      // Legacy owner_user_id fallback for databases without service_center_members.
      if (hasOwnerUserId && hasServiceCenterId) {
        const { rows } = await pool.query(
          `SELECT id FROM service_centers WHERE owner_user_id = $1 ORDER BY created_at ASC LIMIT 1`,
          [req.user.id]
        );
        if (rows[0]?.id) payload.service_center_id = payload.service_center_id || rows[0].id;
      }
    }

    if (hasServiceCenterId && !payload.service_center_id) {
      return res.status(400).json({ message: 'No service center is linked to this account. Please contact admin.' });
    }
    if (hasBranchId && !payload.branch_id) {
      return res.status(400).json({ message: 'No service center branch is linked to this account. Please contact admin.' });
    }

    payload.notes = payload.notes || payload.technician_notes || null;
    const rec = await serviceModel.createServiceRecord(payload);
    if (payload.mileage && parseInt(payload.mileage, 10) > (vehicle.mileage || 0))
      await pool.query('UPDATE vehicles SET mileage=$1 WHERE id=$2',
        [parseInt(payload.mileage, 10), vehicle.id]);
    emitServiceUpdate(req, 'created', rec);
    res.status(201).json({ service: rec });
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
      const hasServiceDate = await hasColumn('service_records', 'service_date');
      const hasDate = await hasColumn('service_records', 'date');
      const orderExpr = hasServiceDate
        ? 'COALESCE(sr.service_date, sr.created_at)'
        : (hasDate ? 'COALESCE(sr.date, sr.created_at)' : 'sr.created_at');
      const ownerCol = (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
      const { rows } = await pool.query(
        `SELECT sr.*,
                json_build_object('id',v.id,'make',v.make,'model',v.model,'license_plate',v.license_plate,'owner_id',v.${ownerCol}) AS vehicle
           FROM service_records sr
           JOIN vehicles v ON v.id = sr.vehicle_id
          WHERE v.${ownerCol} = $1
          ORDER BY ${orderExpr} DESC
          LIMIT $2 OFFSET $3`,
        [req.user.id, limit, offset]
      );
      const { rows: countRows } = await pool.query(
        `SELECT COUNT(*)::int as total FROM service_records sr JOIN vehicles v ON v.id = sr.vehicle_id WHERE v.${ownerCol} = $1`,
        [req.user.id]
      );
      result = { records: rows, total: countRows[0].total };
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
    const updated = await serviceModel.updateServiceRecord(req.params.id, req.body);
    emitServiceUpdate(req, 'updated', updated);
    res.json({ service: updated });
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

module.exports = { create, getAll, getByUser, getById, update, remove, uploadInvoice };
