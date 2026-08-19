const { pool } = require('../config/db');

async function getMaintenanceCostReport(req, res, next) {
  try {
    const { startDate, endDate, vehicleId } = req.query;
    let whereClause = '1=1';
    const params = [];
    if (startDate) {
      params.push(startDate);
      whereClause += ` AND sr.date >= $${params.length}`;
    }
    if (endDate) {
      params.push(endDate);
      whereClause += ` AND sr.date <= $${params.length}`;
    }
    if (vehicleId) {
      params.push(vehicleId);
      whereClause += ` AND sr.vehicle_id = $${params.length}`;
    }
    let vehicleFilter = '';
    if (req.user.role !== 'ADMIN') {
      vehicleFilter = ` AND v.owner_id = $${params.length + 1}`;
      params.push(req.user.id);
    }
    const query = `
      SELECT v.id AS vehicle_id, v.make, v.model, v.license_plate,
             COUNT(sr.id) AS service_count,
             COALESCE(SUM(sr.cost), 0) AS total_cost,
             MIN(sr.date) AS first_service,
             MAX(sr.date) AS last_service
      FROM vehicles v
      LEFT JOIN service_records sr ON v.id = sr.vehicle_id
      WHERE ${whereClause} ${vehicleFilter}
      GROUP BY v.id
      ORDER BY total_cost DESC
    `;
    const { rows } = await pool.query(query, params);
    res.json({ report: rows });
  } catch (err) { next(err); }
}

async function getVehicleUtilization(req, res, next) {
  try {
    const { limit = 20 } = req.query;
    let vehicleFilter = '';
    const params = [limit];
    if (req.user.role !== 'ADMIN') {
      vehicleFilter = ` AND v.owner_id = $${params.length + 1}`;
      params.push(req.user.id);
    }
    const query = `
      SELECT v.id, v.make, v.model, v.mileage,
             COUNT(sr.id) AS total_services,
             COALESCE(SUM(sr.cost), 0) AS total_spent,
             EXTRACT(DAY FROM (NOW() - MAX(sr.date))) AS days_since_last_service
      FROM vehicles v
      LEFT JOIN service_records sr ON v.id = sr.vehicle_id
      WHERE v.is_active = true ${vehicleFilter}
      GROUP BY v.id
      ORDER BY total_services DESC
      LIMIT $1
    `;
    const { rows } = await pool.query(query, params);
    res.json({ utilization: rows });
  } catch (err) { next(err); }
}

async function getServiceCenterRanking(req, res, next) {
  try {
    const { period = 'year' } = req.query;
    let dateFilter = '';
    if (period === 'month') dateFilter = `AND sr.date >= NOW() - INTERVAL '30 days'`;
    else if (period === 'year') dateFilter = `AND sr.date >= NOW() - INTERVAL '1 year'`;
    const query = `
      SELECT u.id, u.name, u.email,
             COUNT(sr.id) AS total_services,
             COALESCE(SUM(sr.cost), 0) AS total_revenue,
             COUNT(DISTINCT sr.vehicle_id) AS unique_vehicles
      FROM users u
      LEFT JOIN service_records sr ON sr.performed_by = u.id
      WHERE u.role = 'SERVICE' ${dateFilter}
      GROUP BY u.id
      ORDER BY total_revenue DESC
    `;
    const { rows } = await pool.query(query);
    res.json({ ranking: rows });
  } catch (err) { next(err); }
}

module.exports = { getMaintenanceCostReport, getVehicleUtilization, getServiceCenterRanking };
