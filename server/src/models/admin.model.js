const { pool } = require('../config/db');
const { hasTable } = require('../utils/schemaCompat');

async function fetchDashboardMetrics() {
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

  return {
    totalUsers:           results[0].rows[0].c,
    totalVehicles:        results[1].rows[0].c,
    totalServices:        results[2].rows[0].c,
    totalMaintenance:     results[3].rows[0].c,
    totalRevenue:         parseFloat(results[4].rows[0].c),
    activeServiceCenters: results[5].rows[0].c,
    avgServiceCost:       parseFloat(results[6].rows[0].c),
    monthlyRevenue:       parseFloat(results[7].rows[0].c),
    revenueByCategory:    results[8].rows
  };
}

async function fetchOperationsOverview() {
  const [
    hasTransferLogs,
    hasBranches,
    hasBranchCapacity,
    hasMembers
  ] = await Promise.all([
    hasTable('vehicle_transfer_logs'),
    hasTable('service_center_branches'),
    hasTable('branch_capacity'),
    hasTable('service_center_members')
  ]);

  const [
    recentTransfers,
    overloadedBranches,
    flaggedMembers,
    suspiciousTransfers
  ] = await Promise.all([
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
          `SELECT scm.id, scm.user_id, scm.service_center_id, scm.branch_id, scm.flagged
           FROM service_center_members scm
           WHERE scm.flagged = true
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

  return {
    pending_verifications: 0,
    recent_transfers: recentTransfers.rows,
    overloaded_branches: overloadedBranches.rows,
    suspicious_member_flags: flaggedMembers.rows,
    suspicious_transfer_patterns: suspiciousTransfers.rows,
    scheduling_conflicts: overloadedBranches.rows.length
  };
}

async function fetchAuditLogs({ resourceType, resourceId, action, userId, startDate, endDate, limit = 20, offset = 0 }) {
  let query = `
    SELECT al.*, 
           COALESCE(u.email, 'system') AS actor_email,
           TRIM(CONCAT(COALESCE(u.first_name, ''), ' ', COALESCE(u.last_name, ''))) AS user_name
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.actor_id
    WHERE 1=1
  `;
  let countQuery = `
    SELECT COUNT(*)::int AS total 
    FROM audit_logs al
    LEFT JOIN users u ON u.id = al.actor_id
    WHERE 1=1
  `;
  const params = [];

  if (resourceType && resourceType.trim()) {
    params.push(resourceType.trim());
    const clause = ` AND al.resource_type = $${params.length}`;
    query += clause;
    countQuery += clause;
  }

  if (resourceId && resourceId.trim()) {
    params.push(resourceId.trim());
    const clause = ` AND al.resource_id = $${params.length}`;
    query += clause;
    countQuery += clause;
  }

  if (action && action.trim()) {
    params.push(`%${action.trim()}%`);
    const clause = ` AND al.action ILIKE $${params.length}`;
    query += clause;
    countQuery += clause;
  }

  if (userId && userId.trim()) {
    params.push(`%${userId.trim()}%`);
    const clause = ` AND (al.actor_id::text ILIKE $${params.length} OR u.email ILIKE $${params.length} OR (u.first_name || ' ' || u.last_name) ILIKE $${params.length})`;
    query += clause;
    countQuery += clause;
  }

  if (startDate && startDate.trim()) {
    params.push(startDate.trim());
    const clause = ` AND al.created_at >= $${params.length}`;
    query += clause;
    countQuery += clause;
  }

  if (endDate && endDate.trim()) {
    params.push(`${endDate.trim()} 23:59:59.999`);
    const clause = ` AND al.created_at <= $${params.length}`;
    query += clause;
    countQuery += clause;
  }

  const countRes = await pool.query(countQuery, params);
  const total = countRes.rows[0]?.total || 0;

  query += ` ORDER BY al.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  const { rows } = await pool.query(query, params);
  return { logs: rows, total };
}

async function recordAuditLog({ actorId, resourceType, resourceId, action, newValues = {} }) {
  const { rows } = await pool.query(
    `INSERT INTO audit_logs (actor_id, resource_type, resource_id, action, new_values, created_at)
     VALUES ($1, $2, $3, $4, $5, now())
     RETURNING *`,
    [actorId, resourceType, resourceId, action, JSON.stringify(newValues)]
  );
  return rows[0];
}

async function fetchServiceCenterPerformance() {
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
         COUNT(DISTINCT sr.vehicle_id)::int AS "uniqueVehicles",
         COUNT(DISTINCT scb.id)::int AS "branchCount",
         COUNT(DISTINCT scb.city)::int AS "cityCount",
         COALESCE(MAX(rv.avg_rating), COALESCE(sc.rating, 0))::numeric AS "averageRating",
         COALESCE(MAX(rv.review_count), COALESCE(sc.total_reviews, 0))::int AS "totalReviews",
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
       GROUP BY sc.id, u.email, u.first_name, u.last_name
       ORDER BY "totalServices" DESC, sc.name ASC`
    );
    return rows;
  } catch {
    const { rows: fallbackRows } = await pool.query(
      `SELECT id, name, status, city, address, phone, email, rating AS "averageRating", total_reviews AS "totalReviews", 0::int AS "totalServices", 0::int AS "uniqueVehicles"
       FROM service_centers ORDER BY name ASC`
    );
    return fallbackRows;
  }
}

async function fetchSuspendedServiceCenters() {
  const { rows } = await pool.query(
    `SELECT sc.id, sc.name, sc.status, scb.city, sc.created_at, sc.updated_at 
     FROM service_centers sc
     LEFT JOIN service_center_branches scb ON sc.id = scb.service_center_id
     WHERE sc.status = 'suspended' 
     ORDER BY sc.updated_at DESC`
  );
  return rows;
}

async function fetchSystemAnalytics({ fromDate, toDate }) {
  const dateFilter = fromDate && toDate ? `WHERE created_at BETWEEN $1 AND $2` : '';
  const params = [];
  if (fromDate && toDate) {
    params.push(fromDate, toDate);
  }

  const query = `
    SELECT
      (SELECT COUNT(*) FROM vehicles) as total_vehicles,
      (SELECT COUNT(*) FROM service_centers WHERE status = 'active') as active_service_centers,
      (SELECT COUNT(*) FROM service_center_members WHERE status = 'active') as active_members,
      (SELECT COUNT(*) FROM service_records ${dateFilter}) as service_records
  `;

  const { rows } = await pool.query(query, params);
  return rows[0] || {};
}

async function fetchMemberAnalyticsSummary(serviceCenterId = null) {
  let query = `
    SELECT 
      COUNT(*) as total_members,
      SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as active_members,
      SUM(CASE WHEN flagged = true THEN 1 ELSE 0 END) as flagged_members
    FROM service_center_members
  `;

  const params = [];
  if (serviceCenterId) {
    params.push(serviceCenterId);
    query += ` WHERE service_center_id = $${params.length}`;
  }

  const { rows } = await pool.query(query, params);
  return rows[0] || {};
}

module.exports = {
  fetchDashboardMetrics,
  fetchOperationsOverview,
  fetchAuditLogs,
  recordAuditLog,
  fetchServiceCenterPerformance,
  fetchSuspendedServiceCenters,
  fetchSystemAnalytics,
  fetchMemberAnalyticsSummary
};
