const { pool } = require('../config/db');
const scModel = require('../models/serviceCenter.model');
const memberModel = require('../models/member.model');
const trustScoreService = require('../services/trustScoreService');
const { getServiceCenterPerformance } = require('./admin.controller');
const { createAndEmitNotification } = require('./notification.controller');

const userModel = require('../models/user.model');

// ============ SERVICE CENTERS - ADMIN ENDPOINTS ============

async function createServiceCenter(req, res, next) {
  try {
    const { name, email, password, city, address, phone, services, specialties, status = 'active' } = req.body;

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
      is_open: true
    });

    if (ownerUserId && center?.id) {
      await pool.query(
        `INSERT INTO service_center_members (service_center_id, user_id, role, trust_score, created_at)
         VALUES ($1, $2, 'manager', 1.0, now())
         ON CONFLICT DO NOTHING`,
        [center.id, ownerUserId]
      ).catch(() => {});
    }

    res.status(201).json({
      success: true,
      message: 'Service center created successfully',
      center
    });
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
        SELECT sr.id, sr.service_type, sr.service_date, sr.cost, sr.mileage_recorded, sr.description, sr.created_at,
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
               COALESCE(SUM(sr.cost), 0)::numeric AS "totalRevenue",
               COUNT(DISTINCT sr.vehicle_id)::int AS "uniqueVehicles"
        FROM service_records sr
        WHERE sr.service_center_id = $1 OR (sr.performed_by = $2 AND $2::uuid IS NOT NULL)
      `, [id, center.owner_user_id || null]).catch(() => ({ rows: [{ totalServices: 0, totalRevenue: 0, uniqueVehicles: 0 }] }))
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
        totalRevenue: parseFloat(perf.totalRevenue || 0),
        uniqueVehicles: perf.uniqueVehicles || 0,
      }
    });
  } catch (err) {
    next(err);
  }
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

    // If status changed, notify owner if present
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
    } catch (notifyErr) {
      console.error('Failed to notify owner about status change:', notifyErr.message);
    }

    // If the center was just approved and it has coordinates, ensure branches table is synced
    try {
      if (updates.status === 'active') {
        // force a location sync into branches by updating with existing coords (this triggers branch sync in model)
        if ((updated.latitude !== null && updated.latitude !== undefined) || (updated.longitude !== null && updated.longitude !== undefined)) {
          await scModel.updateServiceCenter(id, { latitude: updated.latitude, longitude: updated.longitude, address: updated.address, city: updated.city });
        }
      }
    } catch (syncErr) {
      console.error('Failed to sync location to branches on approval:', syncErr.message);
    }

    res.json({
      success: true,
      message: 'Service center updated successfully',
      center: updated
    });
  } catch (err) {
    next(err);
  }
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

      // Notify owner (if any)
      try {
        if (suspended.owner_user_id) {
          await createAndEmitNotification(suspended.owner_user_id, 'service_center_suspended', {
            title: 'Service Center Suspended',
            message: `Your service center has been suspended by an admin.${reason ? ' Reason: ' + reason : ''}`,
            data: { service_center_id: suspended.id }
          }, req);
        }
      } catch (notifyErr) { console.error('Failed to notify owner on suspend:', notifyErr.message); }

      res.json({
        success: true,
        message: `Service center suspended${reason ? ': ' + reason : ''}`,
        center: suspended
      });
  } catch (err) {
    next(err);
  }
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
      center: activated
    });
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
}

// ============ BRANCHES - ADMIN ENDPOINTS ============

async function createBranch(req, res, next) {
  try {
    const { service_center_id, city, address, latitude, longitude } = req.body;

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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
}

// ============ MEMBERS - ADMIN & SC MANAGER ENDPOINTS ============

async function addMember(req, res, next) {
  try {
    const { service_center_id, branch_id, user_id, role } = req.body;

    if (!service_center_id || !branch_id || !user_id || !role) {
      return res.status(400).json({
        message: 'service_center_id, branch_id, user_id, and role are required'
      });
    }

    const validRoles = ['manager', 'technician', 'verifier'];
    if (!validRoles.includes(role)) {
      return res.status(400).json({
        message: `Invalid role. Must be one of: ${validRoles.join(', ')}`
      });
    }

    const center = await scModel.getServiceCenterById(service_center_id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const branch = await scModel.getBranchById(branch_id);
    if (!branch) {
      return res.status(404).json({ message: 'Branch not found' });
    }

    const member = await memberModel.addMember({
      service_center_id,
      branch_id,
      user_id,
      role
    });

    res.status(201).json({
      success: true,
      message: 'Member added successfully',
      member
    });
  } catch (err) {
    if (err.message.includes('already member')) {
      return res.status(409).json({ message: err.message });
    }
    next(err);
  }
}

async function listMembers(req, res, next) {
  try {
    const { service_center_id, branch_id, limit = 50, offset = 0 } = req.query;

    if (!service_center_id && !branch_id) {
      return res.status(400).json({
        message: 'Either service_center_id or branch_id is required'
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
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
  } catch (err) {
    next(err);
  }
}

async function flagMember(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    // Flag the member
    const flagged = await memberModel.flagMember(id);
    
    // Apply trust score penalty
    try {
      await trustScoreService.penaltyOnFlag(id, reason || 'Flagged for review');
    } catch (scoreErr) {
      console.error('[Flag Member] Trust score penalty failed (non-blocking):', scoreErr.message);
      // Don't fail the flag operation if score update fails
    }

    res.json({
      success: true,
      message: `Member flagged for review${reason ? ': ' + reason : ''}`,
      member: flagged
    });
  } catch (err) {
    next(err);
  }
}

async function updateTrustScore(req, res, next) {
  try {
    const { id } = req.params;
    const { score } = req.body;

    if (score === undefined || score === null) {
      return res.status(400).json({ message: 'Trust score is required' });
    }

    const numScore = parseFloat(score);
    if (numScore < 0 || numScore > 1) {
      return res.status(400).json({ message: 'Trust score must be between 0 and 1' });
    }

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    const updated = await memberModel.updateTrustScore(id, numScore);

    res.json({
      success: true,
      message: 'Member trust score updated successfully',
      member: updated
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get productivity metrics for a specific member
 */
async function getMemberProductivityMetrics(req, res, next) {
  try {
    const { id } = req.params;

    const metrics = await memberModel.getMemberProductivityMetrics(id);

    res.json({
      success: true,
      member_metrics: metrics
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get productivity metrics for all members in a service center
 * Used for member comparison and performance dashboard
 */
async function getServiceCenterMemberMetrics(req, res, next) {
  try {
    const { service_center_id } = req.params;
    const { limit = 100, offset = 0 } = req.query;

    if (!service_center_id) {
      return res.status(400).json({
        message: 'service_center_id is required'
      });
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
  } catch (err) {
    next(err);
  }
}

async function getMemberTrustScore(req, res, next) {
  try {
    const { id } = req.params;
    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }
    const scoreData = {
      member_id: member.id,
      user_id: member.user_id,
      name: member.user_name || member.name,
      role: member.role,
      trust_score: member.trust_score || 0.0,
      score: member.trust_score || 0.0,
      flagged: member.flagged || false,
      status: member.status
    };
    res.json({
      success: true,
      data: scoreData,
      ...scoreData
    });
  } catch (err) {
    next(err);
  }
}

async function getServiceCenterTrustScores(req, res, next) {
  try {
    const { id, service_center_id } = req.params;
    const centerId = id || service_center_id;
    const { rows } = await pool.query(
      `SELECT scm.id as member_id, scm.user_id, (u.first_name || ' ' || u.last_name) as name,
              scm.role, scm.trust_score, scm.flagged, scm.status
       FROM service_center_members scm
       JOIN users u ON scm.user_id = u.id
       WHERE scm.service_center_id = $1
       ORDER BY scm.trust_score DESC`,
      [centerId]
    );
    res.json({
      success: true,
      data: rows,
      trust_scores: rows
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createServiceCenter,
  listServiceCenters,
  getServiceCenter,
  updateServiceCenter,
  suspendServiceCenter,
  activateServiceCenter,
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
  updateTrustScore,
  getMemberProductivityMetrics,
  getServiceCenterMemberMetrics,
  getMemberTrustScore,
  getServiceCenterTrustScores
};
