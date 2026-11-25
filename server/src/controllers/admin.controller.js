const { pool } = require('../config/db');
const adminModel = require('../models/admin.model');
const userModel = require('../models/user.model');
const scModel = require('../models/serviceCenter.model');
const memberModel = require('../models/member.model');
const srModel = require('../models/serviceRecord.model');
const emailPreferences = require('../utils/emailPreferences');
const { createAndEmitNotification } = require('./notification.controller');

function sanitizeText(text) {
  if (!text) return null;
  return text
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

async function getDashboardStats(req, res, next) {
  try {
    const stats = await adminModel.fetchDashboardMetrics();
    res.json(stats);
  } catch (err) { next(err); }
}

async function getOperationsOverview(req, res, next) {
  try {
    const overview = await adminModel.fetchOperationsOverview();
    res.json(overview);
  } catch (err) { next(err); }
}

async function getSystemAnalytics(req, res, next) {
  try {
    const { from_date, to_date } = req.query;
    const analytics = await adminModel.fetchSystemAnalytics({
      fromDate: from_date,
      toDate: to_date
    });

    res.json({
      success: true,
      analytics
    });
  } catch (err) { next(err); }
}

async function getAllUsers(req, res, next) {
  try {
    const { users, total } = await userModel.listUsersPaginated(1000, 0);
    res.json({ users, total });
  } catch (err) { next(err); }
}

async function toggleUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const user = await userModel.toggleUserStatus(id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    
    const io = req.app.get('io');
    if (io) {
      io.to('admin:feed').emit('admin-action', { type: 'user_status_toggled', data: user, actor: req.user.id });
    }
    res.json(user);
  } catch (err) { next(err); }
}

async function changeUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const requestingUserId = req.user.id;

    const validRoles = ['admin', 'owner', 'service_center'];
    if (!role || !validRoles.includes(role.toLowerCase())) {
      return res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
    }

    if (String(id) === String(requestingUserId)) {
      return res.status(403).json({ error: 'You cannot change your own role' });
    }

    const normalizedRole = role.toLowerCase();
    const updatedUser = await userModel.updateUserRole(id, normalizedRole);

    if (!updatedUser) {
      return res.status(404).json({ error: 'User not found' });
    }

    setImmediate(() => {
      emailPreferences.initializeDefaultPreferences(id, normalizedRole)
        .catch(err => console.error(`[admin] Error syncing email preferences for user ${id}:`, err.message));
    });

    await adminModel.recordAuditLog({
      actorId: requestingUserId,
      resourceType: 'user',
      resourceId: id,
      action: 'role_change',
      newValues: { old_role: req.user.role, new_role: normalizedRole, target_user_id: id }
    });

    const io = req.app.get('io');
    if (io) {
      io.to('admin:feed').emit('admin-action', {
        type: 'user_role_changed',
        data: updatedUser,
        actor: requestingUserId
      });
      
      io.to(`user:${id}`).emit('role_changed', { 
        new_role: normalizedRole,
        message: 'Your role has been changed. Email preferences have been updated.'
      });
    }

    res.json({ success: true, user: updatedUser });
  } catch (err) { next(err); }
}

async function getAuditLogs(req, res, next) {
  try {
    const { resource_type, resource_id, action, userId, startDate, endDate, from_date, to_date, limit, offset, page } = req.query;

    const limitNum = Math.max(1, Math.min(parseInt(limit, 10) || 20, 100));
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const offsetNum = req.query.page !== undefined ? (pageNum - 1) * limitNum : Math.max(0, parseInt(offset, 10) || 0);

    const { logs, total } = await adminModel.fetchAuditLogs({
      resourceType: resource_type,
      resourceId: resource_id,
      action,
      userId,
      startDate: startDate || from_date,
      endDate: endDate || to_date,
      limit: limitNum,
      offset: offsetNum
    });

    res.json({
      success: true,
      logs,
      audit_logs: logs,
      total,
      page: pageNum,
      limit: limitNum
    });
  } catch (err) { next(err); }
}

async function getAuditLog(req, res, next) {
  return getAuditLogs(req, res, next);
}

async function createServiceCenter(req, res, next) {
  try {
    const { 
      name, 
      email, 
      password, 
      city, 
      address, 
      phone, 
      services, 
      specialties, 
      status = 'active',
      opening_time = '08:00:00',
      closing_time = '18:00:00',
      branch_name
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ message: 'Service center name is required' });
    }

    let ownerUserId = null;
    if (email && password) {
      const existingUser = await userModel.getUserByEmail(email.trim());
      if (existingUser) {
        ownerUserId = existingUser.id;
      } else {
        const newUser = await userModel.createUser({
          email: email.trim(),
          password: password,
          name: name.trim(),
          role: 'service_center'
        });
        ownerUserId = newUser.id;
      }
    }

    const center = await scModel.createCenter({
      name: name.trim(),
      city: city?.trim() || null,
      address: address?.trim() || null,
      phone: phone?.trim() || null,
      email: email?.trim() || null,
      services: Array.isArray(services) ? services : [],
      specialties: Array.isArray(specialties) ? specialties : [],
      owner_user_id: ownerUserId,
      status: status || 'active',
      trust_level: 'medium',
      opening_time: opening_time || '08:00:00',
      closing_time: closing_time || '18:00:00',
      is_open: true
    });

    if (ownerUserId && center?.id) {
      await pool.query(
        `INSERT INTO service_center_members (service_center_id, user_id, role, trust_score, created_at)
         VALUES ($1, $2, 'manager', 1.0, now())
         ON CONFLICT DO NOTHING`,
        [center.id, ownerUserId]
      ).catch(() => null);
    }

    if (center?.id && (city || address)) {
      await pool.query(
        `INSERT INTO service_center_branches (
           service_center_id, name, city, address, phone, email, availability_status, status, created_at
         ) VALUES ($1, $2, $3, $4, $5, $6, 'open', 'active', now())
         ON CONFLICT DO NOTHING`,
        [
          center.id,
          branch_name?.trim() || `${name.trim()} - Main Workshop`,
          city?.trim() || 'Headquarters',
          address?.trim() || null,
          phone?.trim() || null,
          email?.trim() || null
        ]
      ).catch(() => null);
    }

    res.status(201).json({
      success: true,
      message: 'Service center created successfully',
      center
    });
  } catch (err) { next(err); }
}

async function listServiceCenters(req, res, next) {
  try {
    const { status, limit = 100, offset = 0 } = req.query;
    const centers = await scModel.listServiceCenters(
      status || null,
      Math.max(1, Math.min(parseInt(limit) || 100, 200)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      centers,
      count: centers.length
    });
  } catch (err) { next(err); }
}

async function getServiceCenter(req, res, next) {
  try {
    const { id } = req.params;
    const center = await scModel.getServiceCenterById(id);

    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const [branchesRes, membersRes, recordsRes, reviewsRes, performanceRes] = await Promise.all([
      pool.query('SELECT * FROM service_center_branches WHERE service_center_id = $1 ORDER BY city ASC', [id]).catch(() => ({ rows: [] })),
      pool.query(`
        SELECT scm.*, u.email, TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS member_name
        FROM service_center_members scm
        JOIN users u ON u.id = scm.user_id
        WHERE scm.service_center_id = $1
        ORDER BY scm.created_at ASC
      `, [id]).catch(() => ({ rows: [] })),
      pool.query(`
        SELECT sr.id, sr.service_type, sr.service_date, sr.mileage_recorded, sr.description, sr.created_at,
               v.vin, v.make, v.model, v.license_plate
        FROM service_records sr
        LEFT JOIN vehicles v ON v.id = sr.vehicle_id
        WHERE sr.service_center_id = $1 OR (sr.performed_by = $2 AND $2::uuid IS NOT NULL)
        ORDER BY COALESCE(sr.service_date, sr.created_at) DESC
        LIMIT 20
      `, [id, center.owner_user_id || null]).catch(() => ({ rows: [] })),
      pool.query(`
        SELECT r.*, TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS author_name, u.email AS author_email
        FROM reviews r
        LEFT JOIN users u ON u.id = r.owner_id
        WHERE r.service_center_id = $1
        ORDER BY r.created_at DESC
        LIMIT 10
      `, [id]).catch(() => ({ rows: [] })),
      pool.query(`
        SELECT COUNT(DISTINCT sr.id)::int AS "totalServices",
               COUNT(DISTINCT sr.vehicle_id)::int AS "uniqueVehicles"
        FROM service_records sr
        WHERE sr.service_center_id = $1 OR (sr.performed_by = $2 AND $2::uuid IS NOT NULL)
      `, [id, center.owner_user_id || null]).catch(() => ({ rows: [{ totalServices: 0, uniqueVehicles: 0 }] }))
    ]);

    const perf = performanceRes.rows[0] || {};
    let ownerInfo = null;
    if (center.owner_user_id) {
      const ownerRes = await pool.query('SELECT id, email, first_name, last_name FROM users WHERE id = $1', [center.owner_user_id]).catch(() => ({ rows: [] }));
      if (ownerRes.rows.length > 0) {
        ownerInfo = {
          id: ownerRes.rows[0].id,
          email: ownerRes.rows[0].email,
          name: `${ownerRes.rows[0].first_name || ''} ${ownerRes.rows[0].last_name || ''}`.trim()
        };
      }
    }

    res.json({
      success: true,
      center: {
        ...center,
        owner: ownerInfo,
        branches: branchesRes.rows,
        members: membersRes.rows,
        recentServices: recordsRes.rows,
        reviews: reviewsRes.rows,
        totalServices: perf.totalServices || 0,
        uniqueVehicles: perf.uniqueVehicles || 0,
      }
    });
  } catch (err) { next(err); }
}

async function updateServiceCenter(req, res, next) {
  try {
    const { id } = req.params;
    const { name, status, trust_level } = req.body;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const updates = {};
    if (name !== undefined) updates.name = name.trim();
    if (status !== undefined) {
      if (!['active', 'suspended', 'under_review'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status. Must be: active, suspended, or under_review' });
      }
      updates.status = status;
    }
    if (trust_level !== undefined) {
      if (!['low', 'medium', 'high'].includes(trust_level)) {
        return res.status(400).json({ message: 'Invalid trust level. Must be: low, medium, or high' });
      }
      updates.trust_level = trust_level;
    }

    const updated = await scModel.updateServiceCenter(id, updates);

    try {
      if (updates.status && updated.owner_user_id && center.status !== updates.status) {
        const ownerId = updated.owner_user_id;
        let type = 'service_center_rejected';
        let title = 'Service Center Application Updated';
        let message = `Your service center application status changed to: ${updates.status}`;
        if (updates.status === 'active') {
          type = 'service_center_approved';
          title = 'Service Center Approved';
          message = 'Congratulations — your service center has been approved and is now visible to owners.';
        } else if (updates.status === 'suspended') {
          type = 'service_center_suspended';
          title = 'Service Center Suspended';
          message = 'Your service center account has been suspended by the admin.';
        }

        await createAndEmitNotification(ownerId, type, { title, message, data: { service_center_id: updated.id, status: updates.status } }, req);
      }
    } catch (notifyErr) { if (notifyErr) undefined; }

    try {
      if (updates.status === 'active') {
        if ((updated.latitude !== null && updated.latitude !== undefined) || (updated.longitude !== null && updated.longitude !== undefined)) {
          await scModel.updateServiceCenter(id, { latitude: updated.latitude, longitude: updated.longitude, address: updated.address, city: updated.city });
        }
      }
    } catch (syncErr) { if (syncErr) undefined; }

    res.json({
      success: true,
      message: 'Service center updated successfully',
      center: updated
    });
  } catch (err) { next(err); }
}

async function suspendServiceCenter(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const suspended = await scModel.suspendServiceCenter(id);

    try {
      if (suspended.owner_user_id) {
        await createAndEmitNotification(suspended.owner_user_id, 'service_center_suspended', {
          title: 'Service Center Suspended',
          message: `Your service center has been suspended by an admin.${reason ? ' Reason: ' + reason : ''}`,
          data: { service_center_id: suspended.id }
        }, req);
      }
    } catch (notifyErr) { if (notifyErr) undefined; }

    res.json({
      success: true,
      message: `Service center suspended${reason ? ': ' + reason : ''}`,
      service_center: suspended,
      center: suspended
    });
  } catch (err) { next(err); }
}

async function activateServiceCenter(req, res, next) {
  try {
    const { id } = req.params;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const activated = await scModel.activateServiceCenter(id);

    res.json({
      success: true,
      message: 'Service center activated successfully',
      service_center: activated,
      center: activated
    });
  } catch (err) { next(err); }
}

async function reactivateServiceCenter(req, res, next) {
  return activateServiceCenter(req, res, next);
}

async function listSuspendedServiceCenters(req, res, next) {
  try {
    const rows = await adminModel.fetchSuspendedServiceCenters();
    res.json({
      success: true,
      centers: rows
    });
  } catch (err) { next(err); }
}

async function deleteServiceCenter(req, res, next) {
  try {
    const { id } = req.params;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    await scModel.deleteServiceCenter(id);

    res.json({
      success: true,
      message: 'Service center deleted successfully'
    });
  } catch (err) { next(err); }
}

async function getServiceCenterPerformance(_req, res) {
  try {
    const rows = await adminModel.fetchServiceCenterPerformance();
    return res.json(rows);
  } catch {
    return res.status(500).json({ error: 'Failed to fetch performance stats' });
  }
}


async function createBranch(req, res, next) {
  try {
    const { city, address, latitude, longitude, name, phone } = req.body;
    const service_center_id = req.params.id || req.body.service_center_id;

    if (!service_center_id) {
      return res.status(400).json({ message: 'service_center_id is required' });
    }

    if (!city || !city.trim()) {
      return res.status(400).json({ message: 'City is required' });
    }

    const center = await scModel.getServiceCenterById(service_center_id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const lat = latitude ? parseFloat(latitude) : null;
    const lng = longitude ? parseFloat(longitude) : null;

    if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) {
      return res.status(400).json({ message: 'Invalid latitude/longitude' });
    }

    const branch = await scModel.createBranch({
      service_center_id,
      city: city.trim(),
      address: address?.trim() || null,
      latitude: lat,
      longitude: lng
    });

    res.status(201).json({
      success: true,
      message: 'Branch created successfully',
      branch
    });
  } catch (err) { next(err); }
}

async function listBranchesForServiceCenter(req, res, next) {
  try {
    const { id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const branches = await scModel.listBranchesForServiceCenter(
      id,
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      service_center_id: id,
      branches,
      count: branches.length
    });
  } catch (err) { next(err); }
}

async function getBranch(req, res, next) {
  try {
    const { id } = req.params;
    const branch = await scModel.getBranchById(id);

    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    res.json({
      success: true,
      branch
    });
  } catch (err) { next(err); }
}

async function updateBranch(req, res, next) {
  try {
    const { id } = req.params;
    const { city, address, latitude, longitude, status } = req.body;

    const branch = await scModel.getBranchById(id);
    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    const updates = {};
    if (city !== undefined) updates.city = city.trim();
    if (address !== undefined) updates.address = address?.trim() || null;
    if (latitude !== undefined) {
      const lat = parseFloat(latitude);
      if (lat < -90 || lat > 90) return res.status(400).json({ message: 'Invalid latitude' });
      updates.latitude = lat;
    }
    if (longitude !== undefined) {
      const lng = parseFloat(longitude);
      if (lng < -180 || lng > 180) return res.status(400).json({ message: 'Invalid longitude' });
      updates.longitude = lng;
    }
    if (status !== undefined) {
      if (!['active', 'inactive'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status. Must be: active or inactive' });
      }
      updates.status = status;
    }

    const updated = await scModel.updateBranch(id, updates);

    res.json({
      success: true,
      message: 'Branch updated successfully',
      branch: updated
    });
  } catch (err) { next(err); }
}

async function deactivateBranch(req, res, next) {
  try {
    const { id } = req.params;

    const branch = await scModel.getBranchById(id);
    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    const deactivated = await scModel.deactivateBranch(id);

    res.json({
      success: true,
      message: 'Branch deactivated successfully',
      branch: deactivated
    });
  } catch (err) { next(err); }
}

async function activateBranch(req, res, next) {
  try {
    const { id } = req.params;

    const branch = await scModel.getBranchById(id);
    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    const activated = await scModel.activateBranch(id);

    res.json({
      success: true,
      message: 'Branch activated successfully',
      branch: activated
    });
  } catch (err) { next(err); }
}


async function addMember(req, res, next) {
  try {
    let { service_center_id, branch_id, user_id, role, name, phone, email } = req.body;
    role = role || 'technician';

    if (!service_center_id && req.user?.id) {
      const owned = await scModel.findByOwner(req.user.id);
      if (owned) {
        service_center_id = owned.id;
      } else {
        const { rows: mems } = await pool.query(
          `SELECT service_center_id, branch_id FROM service_center_members WHERE user_id = $1 LIMIT 1`,
          [req.user.id]
        );
        if (mems[0]) {
          service_center_id = mems[0].service_center_id;
          branch_id = branch_id || mems[0].branch_id;
        }
      }
    }

    if (service_center_id && !branch_id) {
      const { rows: bRows } = await pool.query(
        `SELECT id FROM service_center_branches WHERE service_center_id = $1 LIMIT 1`,
        [service_center_id]
      );
      if (bRows[0]) {
        branch_id = bRows[0].id;
      }
    }

    if (!user_id && name) {
      const techEmail = email || `tech_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@autotrack.local`;
      try {
        const techUser = await userModel.createUser({
          email: techEmail,
          password: 'TechPassword@123',
          name: name.trim(),
          role: 'mechanic',
          phone: phone || null,
        });
        if (techUser?.id) {
          user_id = techUser.id;
        }
      } catch {
      }
    }

    if (!service_center_id || !user_id) {
      return res.status(400).json({
        message: 'service_center_id and user_id (or technician name) are required'
      });
    }

    const validRoles = ['manager', 'technician', 'verifier', 'mechanic'];
    if (!validRoles.includes(role)) {
      role = 'technician';
    }

    const member = await memberModel.addMember({
      service_center_id,
      branch_id: branch_id || null,
      user_id,
      role
    });

    res.status(201).json({
      success: true,
      message: 'Member added successfully',
      member
    });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ success: false, message: 'User is already a member of this branch' });
    }
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    let { service_center_id, branch_id, limit = 50, offset = 0 } = req.query;

    if (!service_center_id && !branch_id && req.user?.id) {
      const { rows: memberships } = await pool.query(
        `SELECT service_center_id, branch_id FROM service_center_members WHERE user_id = $1 LIMIT 1`,
        [req.user.id]
      );
      if (memberships[0]?.service_center_id) {
        service_center_id = memberships[0].service_center_id;
        branch_id = memberships[0].branch_id || branch_id;
      } else {
        const { rows: ownedCenters } = await pool.query(
          `SELECT id FROM service_centers WHERE owner_user_id = $1 LIMIT 1`,
          [req.user.id]
        );
        if (ownedCenters[0]?.id) {
          service_center_id = ownedCenters[0].id;
        }
      }
    }

    if (!service_center_id && !branch_id) {
      return res.json({
        success: true,
        members: [],
        total: 0
      });
    }

    let result;
    if (branch_id) {
      result = await memberModel.listMembersForBranch(
        branch_id,
        Math.max(1, Math.min(parseInt(limit) || 50, 100)),
        Math.max(0, parseInt(offset) || 0)
      );
    } else {
      result = await memberModel.listMembersForServiceCenter(
        service_center_id,
        Math.max(1, Math.min(parseInt(limit) || 50, 100)),
        Math.max(0, parseInt(offset) || 0)
      );
    }

    res.json({
      success: true,
      members: result.members || result,
      total: result.total || result.length
    });
  } catch (err) { next(err); }
}

async function getMember(req, res, next) {
  try {
    const { id } = req.params;
    const member = await memberModel.getMemberById(id);

    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    res.json({
      success: true,
      member
    });
  } catch (err) { next(err); }
}

async function updateMember(req, res, next) {
  try {
    const { id } = req.params;
    const { role, status, trust_score } = req.body;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const updates = {};
    if (role !== undefined) {
      const validRoles = ['manager', 'technician', 'verifier'];
      if (!validRoles.includes(role)) {
        return res.status(400).json({
          message: `Invalid role. Must be one of: ${validRoles.join(', ')}`
        });
      }
      updates.role = role;
    }
    if (status !== undefined) {
      if (!['active', 'inactive'].includes(status)) {
        return res.status(400).json({ message: 'Invalid status. Must be: active or inactive' });
      }
      updates.status = status;
    }
    if (trust_score !== undefined) {
      const score = parseFloat(trust_score);
      if (score < 0 || score > 1) {
        return res.status(400).json({ message: 'Trust score must be between 0 and 1' });
      }
      updates.trust_score = score;
    }

    const updated = await memberModel.updateMember(id, updates);

    res.json({
      success: true,
      message: 'Member updated successfully',
      member: updated
    });
  } catch (err) { next(err); }
}

async function deactivateMember(req, res, next) {
  try {
    const { id } = req.params;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const deactivated = await memberModel.deactivateMember(id);

    res.json({
      success: true,
      message: 'Member deactivated successfully',
      member: deactivated
    });
  } catch (err) { next(err); }
}

async function activateMember(req, res, next) {
  try {
    const { id } = req.params;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const activated = await memberModel.activateMember(id);

    res.json({
      success: true,
      message: 'Member activated successfully',
      member: activated
    });
  } catch (err) { next(err); }
}

async function flagMember(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const flagged = await memberModel.flagMember(id);

    res.json({
      success: true,
      message: `Member flagged for review${reason ? ': ' + reason : ''}`,
      member: flagged
    });
  } catch (err) { next(err); }
}

async function unflagMember(req, res, next) {
  try {
    const { id } = req.params;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const unflagged = await memberModel.unflagMember(id);

    res.json({
      success: true,
      message: 'Member flag removed successfully',
      member: unflagged
    });
  } catch (err) { next(err); }
}

async function listFlaggedMembers(req, res, next) {
  try {
    const members = await memberModel.listFlaggedMembers();
    res.json({
      success: true,
      members: members || []
    });
  } catch (err) { next(err); }
}

async function getMemberProductivityMetrics(req, res, next) {
  try {
    const { id } = req.params;
    const metrics = await memberModel.getMemberProductivityMetrics(id);

    res.json({
      success: true,
      member_metrics: metrics
    });
  } catch (err) { next(err); }
}

async function getServiceCenterMemberMetrics(req, res, next) {
  try {
    const { service_center_id } = req.params;
    const { limit = 100, offset = 0 } = req.query;

    if (!service_center_id) {
      return res.status(400).json({ message: 'service_center_id is required' });
    }

    const result = await memberModel.getServiceCenterMemberMetrics(
      service_center_id,
      Math.max(1, Math.min(parseInt(limit) || 100, 500)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      metrics: result.metrics,
      total: result.total
    });
  } catch (err) { next(err); }
}

async function getMemberAnalytics(req, res, next) {
  try {
    const { service_center_id } = req.query;
    const member_analytics = await adminModel.fetchMemberAnalyticsSummary(service_center_id);

    res.json({
      success: true,
      member_analytics
    });
  } catch (err) { next(err); }
}

async function createServiceRecord(req, res, next) {
  try {
    const { vehicle_id, service_center_id, branch_id, service_type, description, mileage_recorded, cost } = req.body;

    if (!vehicle_id || !service_center_id || !branch_id) {
      return res.status(400).json({
        message: 'vehicle_id, service_center_id, and branch_id are required'
      });
    }

    const validServiceTypes = ['repair', 'maintenance', 'inspection', 'transfer_support', 'maintenance_reminder_followup'];
    if (service_type && !validServiceTypes.includes(service_type)) {
      return res.status(400).json({
        message: `Invalid service_type. Must be one of: ${validServiceTypes.join(', ')}`
      });
    }

    const mileage = mileage_recorded ? Math.max(0, parseInt(mileage_recorded)) : null;
    const costAmount = cost ? Math.max(0, parseFloat(cost)) : null;

    const record = await srModel.createServiceRecord({
      vehicle_id,
      service_center_id,
      branch_id,
      service_type: service_type || 'maintenance',
      description: sanitizeText(description) || 'No description provided',
      mileage_recorded: mileage,
      cost: costAmount
    });

    res.status(201).json({
      success: true,
      message: 'Service record created successfully',
      service_record: record
    });
  } catch (err) {
    next(err);
  }
}

async function getServiceRecord(req, res, next) {
  try {
    const { id } = req.params;
    const { include_members } = req.query;

    let record;
    if (include_members === 'true') {
      record = await srModel.getServiceRecordWithMembers(id);
    } else {
      record = await srModel.getServiceRecordById(id);
    }

    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    res.json({
      success: true,
      service_record: record
    });
  } catch (err) {
    next(err);
  }
}

async function listServiceRecordsForVehicle(req, res, next) {
  try {
    const { vehicle_id } = req.params;
    const { limit = 50, offset = 0, include_members } = req.query;

    const result = await srModel.listServiceRecordsForVehicle(
      vehicle_id,
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    let records = result.records;

    if (include_members === 'true') {
      records = await Promise.all(
        records.map(async (record) => {
          const members = await memberModel.getCreditedMembersForServiceRecord(record.id);
          return { ...record, assigned_members: members.length ? members : [{ member_name: 'No assigned technician', role: 'unassigned' }] };
        })
      );
    }

    res.json({
      success: true,
      vehicle_id,
      service_records: records,
      total: result.total,
      limit: Math.min(parseInt(limit) || 50, 100),
      offset: Math.max(0, parseInt(offset) || 0)
    });
  } catch (err) {
    next(err);
  }
}

async function listServiceRecordsForBranch(req, res, next) {
  try {
    const { branch_id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await srModel.listServiceRecordsForBranch(
      branch_id,
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      branch_id,
      service_records: result.records,
      total: result.total,
      limit: Math.min(parseInt(limit) || 50, 100),
      offset: Math.max(0, parseInt(offset) || 0)
    });
  } catch (err) {
    next(err);
  }
}

async function listServiceRecordsForServiceCenter(req, res, next) {
  try {
    const { service_center_id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const result = await srModel.listServiceRecordsForServiceCenter(
      service_center_id,
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      service_center_id,
      service_records: result.records,
      total: result.total,
      limit: Math.min(parseInt(limit) || 50, 100),
      offset: Math.max(0, parseInt(offset) || 0)
    });
  } catch (err) {
    next(err);
  }
}

async function updateServiceRecord(req, res, next) {
  try {
    const { id } = req.params;
    const { vehicle_id, service_center_id, branch_id, service_type, description, mileage_recorded, cost } = req.body;

    const record = await srModel.getServiceRecordById(id);
    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    const updates = {};
    if (vehicle_id !== undefined) updates.vehicle_id = vehicle_id;
    if (service_center_id !== undefined) updates.service_center_id = service_center_id;
    if (branch_id !== undefined) updates.branch_id = branch_id;
    if (service_type !== undefined) {
      const validServiceTypes = ['repair', 'maintenance', 'inspection', 'transfer_support', 'maintenance_reminder_followup'];
      if (!validServiceTypes.includes(service_type)) {
        return res.status(400).json({
          message: `Invalid service_type. Must be one of: ${validServiceTypes.join(', ')}`
        });
      }
      updates.service_type = service_type;
    }
    if (description !== undefined) {
      updates.description = sanitizeText(description) || 'No description provided';
    }
    if (mileage_recorded !== undefined) {
      updates.mileage_recorded = mileage_recorded ? Math.max(0, parseInt(mileage_recorded)) : null;
    }
    if (cost !== undefined) {
      updates.cost = cost ? Math.max(0, parseFloat(cost)) : null;
    }

    const updated = await srModel.updateServiceRecord(id, updates);

    res.json({
      success: true,
      message: 'Service record updated successfully',
      service_record: updated
    });
  } catch (err) {
    next(err);
  }
}

async function assignMemberToServiceRecord(req, res, next) {
  try {
    const service_record_id = req.params.id || req.body.service_record_id || req.body.serviceRecordId;
    const { member_id, member_ids, role, contribution_notes, contribution_weight } = req.body;

    if (!service_record_id) {
      return res.status(400).json({ message: 'service_record_id is required' });
    }

    const record = await srModel.getServiceRecordById(service_record_id);
    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    const validRoles = ['lead', 'technician', 'verifier', 'inspector'];
    const assignedRole = (role && validRoles.includes(role)) ? role : 'technician';
    let weight = contribution_weight ? parseFloat(contribution_weight) : 1.0;
    if (weight <= 0 || weight > 1) weight = 1.0;

    if (Array.isArray(member_ids) && member_ids.length > 0) {
      const createdAssignments = [];
      for (const mId of member_ids) {
        const member = await memberModel.getMemberById(mId);
        if (member && member.status === 'active') {
          const assignment = await memberModel.assignMemberToServiceRecord({
            service_record_id,
            member_id: mId,
            role: assignedRole,
            contribution_notes: contribution_notes?.trim() || null,
            contribution_weight: weight
          });
          createdAssignments.push(assignment);
        }
      }
      return res.status(201).json({
        success: true,
        message: `${createdAssignments.length} members assigned to service record successfully`,
        assignments: createdAssignments
      });
    }

    if (!member_id) {
      return res.status(400).json({ message: 'member_id or member_ids array is required' });
    }

    const member = await memberModel.getMemberById(member_id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    if (String(member.service_center_id) !== String(record.service_center_id) || String(member.branch_id) !== String(record.branch_id)) {
      return res.status(400).json({ message: 'Member must belong to same service center and branch as service record' });
    }
    if (member.status !== 'active') {
      return res.status(400).json({ message: 'Only active members can be assigned' });
    }

    const assignment = await memberModel.assignMemberToServiceRecord({
      service_record_id,
      member_id,
      role: assignedRole,
      contribution_notes: contribution_notes?.trim() || null,
      contribution_weight: weight
    });

    res.status(201).json({
      success: true,
      message: 'Member assigned to service record successfully',
      assignment
    });
  } catch (err) {
    next(err);
  }
}

async function getServiceRecordAssignments(req, res, next) {
  try {
    const { id } = req.params;

    const record = await srModel.getServiceRecordById(id);
    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    const assignments = await memberModel.getAssignmentsForServiceRecord(id);

    res.json({
      success: true,
      service_record_id: id,
      assignments,
      total: assignments.length
    });
  } catch (err) {
    next(err);
  }
}

async function getMemberAssignments(req, res, next) {
  try {
    const { member_id } = req.params;
    const { limit = 50, offset = 0 } = req.query;

    const member = await memberModel.getMemberById(member_id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const result = await memberModel.getAssignmentsForMember(
      member_id,
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    res.json({
      success: true,
      member_id,
      assignments: result.assignments,
      total: result.total,
      limit: Math.min(parseInt(limit) || 50, 100),
      offset: Math.max(0, parseInt(offset) || 0)
    });
  } catch (err) {
    next(err);
  }
}

async function getServiceRecordWithMembers(req, res, next) {
  try {
    const { id } = req.params;

    const record = await srModel.getServiceRecordWithMembers(id);
    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    res.json({
      success: true,
      service_record: record
    });
  } catch (err) {
    next(err);
  }
}

async function deleteServiceRecord(req, res, next) {
  try {
    const { id } = req.params;

    const record = await srModel.getServiceRecordById(id);
    if (!record) {
      return res.status(404).json({ 
        success: false,
        message: 'Service record not found' 
      });
    }

    await srModel.deleteServiceRecord(id);

    res.json({
      success: true,
      message: 'Service record deleted successfully',
      deleted_id: id
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getDashboardStats,
  getOperationsOverview,
  getSystemAnalytics,

  getAllUsers,
  toggleUserStatus,
  changeUserRole,

  getAuditLogs,
  getAuditLog,

  createServiceCenter,
  listServiceCenters,
  getServiceCenter,
  updateServiceCenter,
  suspendServiceCenter,
  activateServiceCenter,
  reactivateServiceCenter,
  listSuspendedServiceCenters,
  deleteServiceCenter,
  getServiceCenterPerformance,
  createBranch,
  listBranchesForServiceCenter,
  getBranch,
  updateBranch,
  deactivateBranch,
  activateBranch,
  addMember,
  listMembers,
  getMember,
  updateMember,
  deactivateMember,
  activateMember,
  flagMember,
  unflagMember,
  listFlaggedMembers,
  getMemberProductivityMetrics,
  getServiceCenterMemberMetrics,
  getMemberAnalytics,
  createServiceRecord,
  getServiceRecord,
  listServiceRecordsForVehicle,
  listServiceRecordsForBranch,
  listServiceRecordsForServiceCenter,
  updateServiceRecord,
  deleteServiceRecord,
  assignMemberToServiceRecord,
  getServiceRecordAssignments,
  getMemberAssignments,
  getServiceRecordWithMembers
};
