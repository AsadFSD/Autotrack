
const vehicleModel = require('../models/vehicle.model');
const scModel = require('../models/serviceCenter.model');
const memberModel = require('../models/member.model');
const trustScoreService = require('../services/trustScoreService');
const { pool } = require('../config/db');

// Helper function for sanitizing free-text fields (XSS prevention)
function sanitizeText(text) {
  if (!text) return null;
  // Trim whitespace and escape HTML special characters
  return text
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}


// ============ SERVICE CENTER CONTROL ============

async function suspendServiceCenter(req, res, next) {
  try {
    const { id } = req.params;
    const { reason } = req.body;

    const center = await scModel.getServiceCenterById(id);
    if (!center) {
      return res.status(404).json({ message: 'Service center not found' });
    }

    const suspended = await scModel.suspendServiceCenter(id);

    res.json({
      success: true,
      message: `Service center suspended${reason ? ': ' + reason : ''}`,
      service_center: suspended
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
      service_center: activated
    });
  } catch (err) {
    next(err);
  }
}

async function reactivateServiceCenter(req, res, next) {
  return activateServiceCenter(req, res, next);
}

async function listSuspendedServiceCenters(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT sc.id, sc.name, sc.status, scb.city, sc.created_at, sc.updated_at 
       FROM service_centers sc
       LEFT JOIN service_center_branches scb ON sc.id = scb.service_center_id
       WHERE sc.status = 'suspended' 
       ORDER BY sc.updated_at DESC`
    );
    res.json({
      success: true,
      centers: rows
    });
  } catch (err) {
    next(err);
  }
}

// ============ MEMBER FLAGGING & TRUST SCORING ============

async function listFlaggedMembers(req, res, next) {
  try {
    const members = await memberModel.listFlaggedMembers();
    res.json({
      success: true,
      members: members || []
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

    const flagged = await memberModel.flagMember(id);

    res.json({
      success: true,
      message: `Member flagged for review${reason ? ': ' + reason : ''}`,
      member: flagged
    });
  } catch (err) {
    next(err);
  }
}

async function unflagMember(req, res, next) {
  try {
    const { id } = req.params;

    const member = await memberModel.getMemberById(id);
    if (!member) {
      return res.status(404).json({ message: 'Member not found' });
    }

    // Unflag the member
    const unflagged = await memberModel.unflagMember(id);

    // Apply trust score bonus for resolving the issue
    try {
      await trustScoreService.bonusOnUnflag(id);
    } catch (scoreErr) {
      console.error('[Unflag Member] Trust score bonus failed (non-blocking):', scoreErr.message);
      // Don't fail the unflag operation if score update fails
    }

    res.json({
      success: true,
      message: 'Member flag removed successfully',
      member: unflagged
    });
  } catch (err) {
    next(err);
  }
}

async function updateMemberTrustScore(req, res, next) {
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

// ============ AUDIT LOGGING & REPORTING ============

async function getAuditLog(req, res, next) {
  try {
    const { resource_type, resource_id, action, limit = 50, offset = 0 } = req.query;

    let query = 'SELECT * FROM audit_logs WHERE 1=1';
    const params = [];

    if (resource_type) {
      params.push(resource_type);
      query += ` AND resource_type = $${params.length}`;
    }

    if (resource_id) {
      params.push(resource_id);
      query += ` AND resource_id = $${params.length}`;
    }

    if (action) {
      params.push(action);
      query += ` AND action = $${params.length}`;
    }

    query += ` ORDER BY created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(
      Math.max(1, Math.min(parseInt(limit) || 50, 100)),
      Math.max(0, parseInt(offset) || 0)
    );

    const { rows } = await pool.query(query, params);
    const { rows: countRows } = await pool.query(
      'SELECT COUNT(*)::int as total FROM audit_logs'
    );

    res.json({
      success: true,
      audit_logs: rows,
      total: countRows[0].total
    });
  } catch (err) {
    next(err);
  }
}

async function getSystemAnalytics(req, res, next) {
  try {
    const { from_date, to_date } = req.query;

    const dateFilter = from_date && to_date ? `WHERE created_at BETWEEN $1 AND $2` : '';
    const params = [];
    if (from_date && to_date) {
      params.push(from_date, to_date);
    }

    const query = `
      SELECT
        (SELECT COUNT(*) FROM vehicles) as total_vehicles,
        (SELECT COUNT(*) FROM service_centers WHERE status = 'active') as active_service_centers,
        (SELECT COUNT(*) FROM service_center_members WHERE status = 'active') as active_members,
        (SELECT COUNT(*) FROM service_records ${dateFilter}) as service_records,
        (SELECT AVG(trust_score) FROM service_center_members WHERE status = 'active') as avg_member_trust_score
    `;

    const { rows } = await pool.query(query, params);

    res.json({
      success: true,
      analytics: rows[0]
    });
  } catch (err) {
    next(err);
  }
}

async function getMemberAnalytics(req, res, next) {
  try {
    const { service_center_id } = req.query;

    let query = `
      SELECT 
        COUNT(*) as total_members,
        SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_members,
        SUM(CASE WHEN flagged = true THEN 1 ELSE 0 END) as flagged_members,
        AVG(trust_score) as avg_trust_score
      FROM service_center_members
    `;

    const params = [];
    if (service_center_id) {
      params.push(service_center_id);
      query += ` WHERE service_center_id = $${params.length}`;
    }

    const { rows } = await pool.query(query, params);

    res.json({
      success: true,
      member_analytics: rows[0]
    });
  } catch (err) {
    next(err);
  }
}

async function listDisputes(req, res, next) {
  try {
    const { status, vehicle_id, limit = 50, offset = 0 } = req.query;
    let query = `
      SELECT vd.*, 
             v.vin, v.make, v.model, v.license_plate,
             u.email as raised_by_email, (u.first_name || ' ' || u.last_name) as raised_by_name,
             a.email as resolved_by_email
      FROM vehicle_disputes vd
      LEFT JOIN vehicles v ON vd.vehicle_id = v.id
      LEFT JOIN users u ON vd.raised_by_user_id = u.id
      LEFT JOIN users a ON vd.resolved_by_admin_id = a.id
      WHERE 1=1
    `;
    const params = [];
    if (status) {
      params.push(status);
      query += ` AND vd.status = $${params.length}`;
    }
    if (vehicle_id) {
      params.push(vehicle_id);
      query += ` AND vd.vehicle_id = $${params.length}`;
    }
    query += ` ORDER BY vd.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(
      Math.max(1, Math.min(parseInt(limit, 10) || 50, 100)),
      Math.max(0, parseInt(offset, 10) || 0)
    );

    const { rows } = await pool.query(query, params);
    const countRes = await pool.query('SELECT COUNT(*)::int as total FROM vehicle_disputes');

    res.json({
      success: true,
      disputes: rows,
      total: countRes.rows[0]?.total || 0
    });
  } catch (err) {
    next(err);
  }
}

async function resolveDispute(req, res, next) {
  try {
    const { id } = req.params;
    const { status = 'resolved', resolution_notes } = req.body;

    const { rows: existing } = await pool.query('SELECT * FROM vehicle_disputes WHERE id = $1', [id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'Dispute not found' });
    }

    const { rows } = await pool.query(
      `UPDATE vehicle_disputes 
       SET status = $1, resolution_notes = $2, resolved_by_admin_id = $3, updated_at = now()
       WHERE id = $4
       RETURNING *`,
      [status, resolution_notes || null, req.user.id, id]
    );

    // If dispute is resolved or rejected, check if vehicle status can be restored to active if needed
    if (status === 'resolved' || status === 'rejected') {
      const dispute = rows[0];
      const { rows: otherOpen } = await pool.query(
        `SELECT id FROM vehicle_disputes WHERE vehicle_id = $1 AND id != $2 AND status IN ('open', 'investigating')`,
        [dispute.vehicle_id, id]
      );
      if (otherOpen.length === 0) {
        await pool.query(`UPDATE vehicles SET status = 'active', updated_at = now() WHERE id = $1 AND status = 'disputed'`, [dispute.vehicle_id]);
      }
    }

    res.json({
      success: true,
      message: 'Dispute updated successfully',
      dispute: rows[0]
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  suspendServiceCenter,
  activateServiceCenter,
  reactivateServiceCenter,
  listSuspendedServiceCenters,
  listFlaggedMembers,
  flagMember,
  unflagMember,
  updateMemberTrustScore,
  getAuditLog,
  getSystemAnalytics,
  getMemberAnalytics,
  listDisputes,
  resolveDispute
};
