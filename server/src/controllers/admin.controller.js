const { pool } = require('../config/db');
const { hasTable, hasColumn } = require('../utils/schemaCompat');
const emailPreferences = require('../utils/emailPreferences');

async function getDashboardStats(req, res, next) {
  try {
    const queries = [
      pool.query("SELECT COUNT(*)::int AS c FROM users WHERE is_active = true"),
      pool.query("SELECT COUNT(*)::int AS c FROM vehicles"),
      pool.query("SELECT COUNT(*)::int AS c FROM service_records"),
      pool.query("SELECT COUNT(*)::int AS c FROM maintenance_schedules WHERE is_active = true"),
      pool.query("SELECT COALESCE(SUM(cost),0)::numeric AS c FROM service_records"),
      pool.query("SELECT COUNT(*)::int AS c FROM service_centers WHERE status = 'active'"),
      pool.query("SELECT COALESCE(AVG(cost),0)::numeric AS c FROM service_records WHERE cost > 0"),
      pool.query("SELECT COALESCE(SUM(cost),0)::numeric AS c FROM service_records WHERE service_date >= (CURRENT_DATE - INTERVAL '30 days') OR (service_date IS NULL AND created_at >= (CURRENT_DATE - INTERVAL '30 days'))"),
      pool.query(`
        SELECT COALESCE(sr.service_type, 'General Maintenance') AS category,
               COUNT(sr.id)::int AS count,
               COALESCE(SUM(sr.cost), 0)::numeric AS total_cost
        FROM service_records sr
        GROUP BY sr.service_type
        ORDER BY total_cost DESC
        LIMIT 6
      `).catch(() => ({ rows: [] }))
    ];
    const results = await Promise.all(queries);
    res.json({
      totalUsers:           results[0].rows[0].c,
      totalVehicles:        results[1].rows[0].c,
      totalServices:        results[2].rows[0].c,
      totalMaintenance:     results[3].rows[0].c,
      totalRevenue:         parseFloat(results[4].rows[0].c),
      activeServiceCenters: results[5].rows[0].c,
      avgServiceCost:       parseFloat(results[6].rows[0].c),
      monthlyRevenue:       parseFloat(results[7].rows[0].c),
      revenueByCategory:    results[8].rows
    });
  } catch (err) { next(err); }
}

async function getOperationsOverview(req, res, next) {
  try {
    const [
      hasVerifications,
      hasTransferLogs,
      hasBranches,
      hasBranchCapacity,
      hasMembers
    ] = await Promise.all([
      hasTable('vehicle_verifications'),
      hasTable('vehicle_transfer_logs'),
      hasTable('service_center_branches'),
      hasTable('branch_capacity'),
      hasTable('service_center_members')
    ]);

    const [
      pendingVerifications,
      recentTransfers,
      overloadedBranches,
      flaggedMembers,
      suspiciousTransfers
    ] = await Promise.all([
      hasVerifications
        ? pool.query(`SELECT COUNT(*)::int AS count FROM vehicle_verifications WHERE verification_status = 'pending'`)
        : Promise.resolve({ rows: [{ count: 0 }] }),
      hasTransferLogs
        ? pool.query(
            `SELECT vtl.*, v.vin, sc.name AS service_center_name, scb.city AS branch_city
             FROM vehicle_transfer_logs vtl
             LEFT JOIN vehicles v ON v.id = vtl.vehicle_id
             LEFT JOIN service_centers sc ON sc.id = vtl.service_center_id
             LEFT JOIN service_center_branches scb ON scb.id = vtl.branch_id
             ORDER BY vtl.timestamp DESC
             LIMIT 10`
          )
        : Promise.resolve({ rows: [] }),
      hasBranches && hasBranchCapacity
        ? pool.query(
            `SELECT bc.branch_id, sc.name AS service_center_name, scb.city, bc.max_slots, bc.booked_slots
             FROM branch_capacity bc
             INNER JOIN service_center_branches scb ON scb.id = bc.branch_id
             INNER JOIN service_centers sc ON sc.id = scb.service_center_id
             WHERE bc.capacity_date = CURRENT_DATE
               AND bc.max_slots > 0
               AND bc.booked_slots >= CEIL(bc.max_slots * 0.8)
             ORDER BY bc.booked_slots DESC`
          )
        : Promise.resolve({ rows: [] }),
      hasMembers
        ? pool.query(
            `SELECT scm.id, scm.user_id, scm.service_center_id, scm.branch_id, scm.trust_score, scm.flagged
             FROM service_center_members scm
             WHERE scm.flagged = true OR scm.trust_score < 0.35
             ORDER BY scm.updated_at DESC
             LIMIT 20`
          )
        : Promise.resolve({ rows: [] }),
      hasTransferLogs
        ? pool.query(
            `SELECT vehicle_id, COUNT(*)::int AS transfer_count
             FROM vehicle_transfer_logs
             WHERE timestamp >= now() - interval '30 days'
             GROUP BY vehicle_id
             HAVING COUNT(*) >= 3
             ORDER BY transfer_count DESC`
          )
        : Promise.resolve({ rows: [] })
    ]);

    res.json({
      pending_verifications: pendingVerifications.rows[0].count,
      recent_transfers: recentTransfers.rows,
      overloaded_branches: overloadedBranches.rows,
      suspicious_member_flags: flaggedMembers.rows,
      suspicious_transfer_patterns: suspiciousTransfers.rows,
      scheduling_conflicts: overloadedBranches.rows.length
    });
  } catch (err) {
    next(err);
  }
}

async function getAllUsers(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT id, email, (first_name || ' ' || last_name) AS name, role, is_active, created_at FROM users ORDER BY created_at DESC`
    );
    res.json({ users: rows, total: rows.length });
  } catch (err) { next(err); }
}

async function toggleUserStatus(req, res, next) {
  try {
    const { id } = req.params;
    const { rows } = await pool.query(
      'UPDATE users SET is_active = NOT is_active WHERE id = $1 RETURNING id, email, (first_name || \' \' || last_name) AS name, role, is_active',
      [id]
    );
    if (!rows.length) return res.status(404).json({ message: 'User not found' });
    const io = req.app.get('io');
    if (io) {
      io.to('admin:feed').emit('admin-action', { type: 'user_status_toggled', data: rows[0], actor: req.user.id });
    }
    res.json(rows[0]);
  } catch (err) { next(err); }
}

async function changeUserRole(req, res, next) {
  try {
    const { id } = req.params;
    const { role } = req.body;
    const requestingUserId = req.user.id;

    // Validate role
    const validRoles = ['admin', 'owner', 'service_center'];
    if (!role || !validRoles.includes(role.toLowerCase())) {
      return res.status(400).json({ error: `Invalid role. Must be one of: ${validRoles.join(', ')}` });
    }

    // Prevent self-demotion
    if (String(id) === String(requestingUserId)) {
      return res.status(403).json({ error: 'You cannot change your own role' });
    }

    // Normalize role to lowercase (matches schema CHECK constraint)
    const normalizedRole = role.toLowerCase();

    // Update user role
    const { rows } = await pool.query(
      'UPDATE users SET role = $1 WHERE id = $2 RETURNING id, email, (first_name || \' \' || last_name) AS name, role, is_active',
      [normalizedRole, id]
    );

    if (!rows.length) {
      return res.status(404).json({ error: 'User not found' });
    }

    const updatedUser = rows[0];

    // Sync email preferences for new role (async, non-blocking)
    setImmediate(() => {
      emailPreferences.initializeDefaultPreferences(id, normalizedRole)
        .catch(err => console.error(`[admin] Error syncing email preferences for user ${id}:`, err.message));
    });

    // Log the change to audit_logs
    await pool.query(
      `INSERT INTO audit_logs (actor_id, resource_type, resource_id, action, new_values, created_at)
       VALUES ($1, $2, $3, $4, $5, now())`,
      [
        requestingUserId,
        'user',
        id,
        'role_change',
        JSON.stringify({ old_role: req.user.role, new_role: normalizedRole, target_user_id: id })
      ]
    );

    // Emit socket event
    const io = req.app.get('io');
    if (io) {
      io.to('admin:feed').emit('admin-action', {
        type: 'user_role_changed',
        data: updatedUser,
        actor: requestingUserId
      });
      // Emit to user room for preference update notification
      io.to(`user:${id}`).emit('role_changed', { 
        new_role: normalizedRole,
        message: 'Your role has been changed. Email preferences have been updated.'
      });
    }

    res.json({ success: true, user: updatedUser });
  } catch (err) {
    next(err);
  }
}

async function getAuditLogs(req, res, next) {
  try {
    const page   = Math.max(1, parseInt(req.query.page  || '1', 10));
    const limit  = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;
    const { rows } = await pool.query(
      `SELECT al.*, (u.first_name || ' ' || u.last_name) AS user_name
         FROM audit_logs al
         LEFT JOIN users u ON u.id = al.actor_id
        ORDER BY al.created_at DESC
        LIMIT $1 OFFSET $2`,
      [limit, offset]
    );
    const { rows: [{ total }] } = await pool.query('SELECT COUNT(*)::int AS total FROM audit_logs');
    res.json({ logs: rows, total, page, limit });
  } catch (err) { next(err); }
}

async function getServiceCenterPerformance(req, res, next) {
  try {
    const { rows } = await pool.query(
      `SELECT
         sc.id,
         sc.name,
         COALESCE(sc.status, 'active') AS status,
         COALESCE(sc.trust_level, 'medium') AS trust_level,
         sc.city,
         sc.address,
         sc.phone,
         sc.email,
         sc.specialties,
         sc.services,
         sc.is_open,
         sc.opening_time,
         sc.closing_time,
         sc.created_at,
         u.email AS owner_email,
         TRIM(CONCAT(u.first_name, ' ', u.last_name)) AS owner_name,
         COUNT(DISTINCT sr.id)::int AS "totalServices",
         COALESCE(SUM(sr.cost), 0)::numeric AS "totalRevenue",
         COUNT(DISTINCT sr.vehicle_id)::int AS "uniqueVehicles",
         COUNT(DISTINCT scb.id)::int AS "branchCount",
         COUNT(DISTINCT scb.city)::int AS "cityCount",
         COALESCE(rv.avg_rating, COALESCE(sc.rating, 0))::numeric AS "averageRating",
         COALESCE(rv.review_count, COALESCE(sc.total_reviews, 0))::int AS "totalReviews",
         STRING_AGG(DISTINCT scb.city, ', ') AS "cities"
       FROM service_centers sc
       LEFT JOIN users u ON sc.owner_user_id = u.id
       LEFT JOIN service_center_branches scb ON scb.service_center_id = sc.id
       LEFT JOIN (
         SELECT service_center_id, ROUND(AVG(rating)::numeric, 1) AS avg_rating, COUNT(*)::int AS review_count
         FROM reviews
         GROUP BY service_center_id
       ) rv ON rv.service_center_id = sc.id
       LEFT JOIN service_records sr ON (sr.service_center_id = sc.id OR (sc.owner_user_id IS NOT NULL AND sr.performed_by = sc.owner_user_id))
       GROUP BY sc.id, sc.name, sc.status, sc.trust_level, sc.city, sc.address, sc.phone, sc.email, sc.specialties, sc.services, sc.is_open, sc.opening_time, sc.closing_time, sc.created_at, u.email, u.first_name, u.last_name
       ORDER BY "totalRevenue" DESC, "totalServices" DESC, sc.name ASC`
    );
    return res.json(rows);
  } catch (err) {
    try {
      const { rows: fallbackRows } = await pool.query(
        `SELECT id, name, status, city, address, phone, email, rating AS "averageRating", total_reviews AS "totalReviews", 0::int AS "totalServices", 0::numeric AS "totalRevenue", 0::int AS "uniqueVehicles"
         FROM service_centers ORDER BY name ASC`
      );
      return res.json(fallbackRows);
    } catch (fallbackErr) {
      next(err);
    }
  }
}

module.exports = { getDashboardStats, getOperationsOverview, getAllUsers, toggleUserStatus, changeUserRole, getAuditLogs, getServiceCenterPerformance };
