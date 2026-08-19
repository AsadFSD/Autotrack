const { pool } = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');

/**
 * Calculate next service date and mileage based on daily usage
 */
function calculateNextService(lastDate, lastMileage, intervalDays, intervalMiles, dailyUsageKm) {
  const nextDate = new Date(lastDate);
  nextDate.setDate(nextDate.getDate() + intervalDays);

  const nextMileage = lastMileage + intervalMiles;

  // If daily usage is provided, also calculate based on usage
  let usageBasedDate = null;
  if (dailyUsageKm > 0 && intervalMiles > 0) {
    const daysToNextService = Math.ceil(intervalMiles / dailyUsageKm);
    usageBasedDate = new Date(lastDate);
    usageBasedDate.setDate(usageBasedDate.getDate() + daysToNextService);
  }

  // Use the earliest date (whichever comes first: time-based or usage-based)
  const finalNextDate = usageBasedDate && usageBasedDate < nextDate ? usageBasedDate : nextDate;

  return {
    next_service_date: finalNextDate.toISOString().split('T')[0],
    next_service_mileage: nextMileage
  };
}

/**
 * Create maintenance schedule
 */
async function createMaintenanceSchedule(data) {
  const {
    user_id,
    vehicle_id,
    service_name,
    service_type,
    description,
    assigned_to,
    daily_usage_km,
    interval_miles,
    interval_days,
    last_service_date,
    last_service_mileage,
    status = 'pending'
  } = data;

  // Calculate next service
  const { next_service_date, next_service_mileage } = calculateNextService(
    new Date(last_service_date || new Date()),
    last_service_mileage || 0,
    interval_days || 0,
    interval_miles || 0,
    daily_usage_km || 0
  );

  const hasUserId = await hasColumn('maintenance_schedules', 'user_id');
  const hasAssignedTo = await hasColumn('maintenance_schedules', 'assigned_to');
  const hasStatus = await hasColumn('maintenance_schedules', 'status');
  const hasAssignedDate = await hasColumn('maintenance_schedules', 'assigned_date');
  const hasIsActive = await hasColumn('maintenance_schedules', 'is_active');
  
  const params = [user_id, vehicle_id, service_name, service_type, description];
  let query = `INSERT INTO maintenance_schedules
    (user_id, vehicle_id, service_name, service_type, description`;
  
  if (hasAssignedTo) {
    params.push(assigned_to || null);
    query += `, assigned_to`;
  }
  
  params.push(daily_usage_km, interval_miles, interval_days, last_service_date, last_service_mileage, next_service_date, next_service_mileage);
  query += `, daily_usage_km, interval_miles, interval_days, last_service_date, last_service_mileage, next_service_date, next_service_mileage`;
  
  if (hasStatus) {
    params.push(status);
    query += `, status`;
  }
  
  if (hasAssignedDate && assigned_to) {
    params.push(new Date().toISOString());
    query += `, assigned_date`;
  }
  
  if (hasIsActive) {
    params.push(true);
    query += `, is_active`;
  }
  
  query += `) VALUES (${Array(params.length).fill(0).map((_, i) => `$${i + 1}`).join(', ')})
    RETURNING *`;
  
  const { rows } = await pool.query(query, params);
  return rows[0];
}

/**
 * Get maintenance schedules for user (owner) or service center
 */
async function getMaintenanceSchedulesForUser(userId, vehicleId = null, limit = 20, offset = 0, role = null) {
  const hasUserId = await hasColumn('maintenance_schedules', 'user_id');
  const hasAssignedTo = await hasColumn('maintenance_schedules', 'assigned_to');
  const ownerCol = (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
  const hasNextServiceDate = await hasColumn('maintenance_schedules', 'next_service_date');
  const hasNextServiceMileage = await hasColumn('maintenance_schedules', 'next_service_mileage');
  
  let whereConditions = [];
  let params = [];

  // If user is a service center, get schedules assigned to their service center
  if (role && ['SERVICE_CENTER', 'SERVICE'].includes(String(role).toUpperCase())) {
    console.log(`📋 Query for SERVICE_CENTER role - getting assigned schedules`);
    if (hasAssignedTo) {
      // Get service centers that this user belongs to
      whereConditions.push(`ms.assigned_to IN (SELECT service_center_id FROM service_center_members WHERE user_id = $${params.length + 1})`);
      params.push(userId);
    }
  } else {
    // Otherwise get schedules owned by the user (owner)
    console.log(`📋 Query for OWNER role - getting owned schedules`);
    if (hasUserId) {
      whereConditions.push(`ms.user_id = $${params.length + 1}`);
    } else {
      whereConditions.push(`v.${ownerCol} = $${params.length + 1}`);
    }
    params.push(userId);
  }

  // Add vehicle filter if provided
  if (vehicleId) {
    whereConditions.push(`ms.vehicle_id = $${params.length + 1}`);
    params.push(vehicleId);
    console.log(`📋 Adding vehicle filter: ${vehicleId}`);
  }

  const whereClause = whereConditions.length > 0 ? whereConditions.join(' AND ') : '1=1';
  console.log(`📋 WHERE clause: ${whereClause}`);

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM maintenance_schedules ms
                      INNER JOIN vehicles v ON ms.vehicle_id = v.id
                      WHERE ${whereClause}`;
  
  console.log(`📋 COUNT QUERY:\n${countQuery}`);
  console.log(`📋 COUNT PARAMS:`, params);
  
  const { rows: countRows } = await pool.query(countQuery, params);
  const total = parseInt(countRows[0]?.total || 0);
  console.log(`📋 Total records found: ${total}`);

  // Get paginated results
  let query = `SELECT ms.*, v.vin, v.make, v.model
               FROM maintenance_schedules ms
               INNER JOIN vehicles v ON ms.vehicle_id = v.id
               WHERE ${whereClause}`;

  if (hasNextServiceDate || hasNextServiceMileage) {
    query += ` ORDER BY ${hasNextServiceDate ? 'ms.next_service_date' : 'ms.next_due_at'} ASC`;
  }

  // Add limit and offset
  query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
  params.push(limit, offset);

  console.log(`📋 MAIN QUERY:\n${query}`);
  console.log(`📋 MAIN PARAMS:`, params);

  const { rows } = await pool.query(query, params);
  console.log(`📋 ✅ Returned ${rows.length} rows (total available: ${total})`);
  if (rows.length > 0) {
    console.log(`📋 First record: id=${rows[0].id}, service=${rows[0].service_name}, assigned_to=${rows[0].assigned_to}`);
  }
  return { schedules: rows, total };
}

/**
 * Get upcoming maintenance reminders
 */
async function getUpcomingMaintenance(userId, daysAhead = 30) {
  const hasUserId = await hasColumn('maintenance_schedules', 'user_id');
  const ownerCol = (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
  const futureDate = new Date();
  futureDate.setDate(futureDate.getDate() + daysAhead);

  const hasNextServiceDate = await hasColumn('maintenance_schedules', 'next_service_date');
  const { rows } = hasNextServiceDate ? await pool.query(
    `SELECT ms.*, v.vin, v.make, v.model,
            CASE 
              WHEN ms.next_service_date <= $2 THEN 'due_soon'
              WHEN ms.next_service_mileage <= v.mileage + (ms.daily_usage_km * 7) THEN 'mileage_due'
              ELSE 'upcoming'
            END as urgency
     FROM maintenance_schedules ms
     INNER JOIN vehicles v ON ms.vehicle_id = v.id
     WHERE ${hasUserId ? 'ms.user_id' : `v.${ownerCol}`} = $1 
     AND (ms.next_service_date <= $2 OR ms.next_service_mileage <= v.mileage + (ms.daily_usage_km * 30))
     ORDER BY 
       CASE 
         WHEN ms.next_service_date <= CURRENT_DATE + INTERVAL '7 days' THEN 1
         WHEN ms.next_service_mileage <= v.mileage + (ms.daily_usage_km * 7) THEN 2
         ELSE 3
       END,
       ms.next_service_date ASC`,
    [userId, futureDate.toISOString().split('T')[0]]
  ) : await pool.query(
    `SELECT ms.*, v.vin, v.make, v.model,
            CASE WHEN ms.next_due_at <= $2 THEN 'due_soon' ELSE 'upcoming' END as urgency
     FROM maintenance_schedules ms
     INNER JOIN vehicles v ON ms.vehicle_id = v.id
     WHERE ${hasUserId ? 'ms.user_id' : `v.${ownerCol}`} = $1
       AND ms.next_due_at <= $2
     ORDER BY ms.next_due_at ASC`,
    [userId, futureDate.toISOString().split('T')[0]]
  );

  return rows;
}

/**
 * Update maintenance schedule
 */
async function updateMaintenanceSchedule(id, updates) {
  const allowed = ['service_name', 'description', 'daily_usage_km', 'interval_miles', 
                   'interval_days', 'last_service_date', 'last_service_mileage', 'is_active', 
                   'status', 'assigned_to', 'response_status'];
  
  // If updating service intervals or dates, recalculate next service
  const needsRecalc = updates.interval_days || updates.interval_miles || 
                     updates.last_service_date || updates.last_service_mileage || 
                     updates.daily_usage_km;

  if (needsRecalc) {
    const current = await getMaintenanceScheduleById(id);
    if (current) {
      const finalUpdates = { ...updates };
      
      const lastDate = updates.last_service_date ? new Date(updates.last_service_date) : new Date(current.last_service_date);
      const lastMileage = updates.last_service_mileage || current.last_service_mileage || 0;
      const intervalDays = updates.interval_days || current.interval_days || 0;
      const intervalMiles = updates.interval_miles || current.interval_miles || 0;
      const dailyUsage = updates.daily_usage_km || current.daily_usage_km || 0;

      const { next_service_date, next_service_mileage } = calculateNextService(
        lastDate, lastMileage, intervalDays, intervalMiles, dailyUsage
      );

      finalUpdates.next_service_date = next_service_date;
      finalUpdates.next_service_mileage = next_service_mileage;
      
      updates = finalUpdates;
    }
  }

  // If assigning to a service center, update assigned_date
  if (updates.assigned_to && !updates.assigned_date) {
    const hasAssignedDate = await hasColumn('maintenance_schedules', 'assigned_date');
    if (hasAssignedDate) {
      updates.assigned_date = new Date().toISOString();
    }
  }

  const setClauses = [];
  const params = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (allowed.includes(key) || key.startsWith('next_')) {
      params.push(value);
      setClauses.push(`${key} = $${params.length}`);
    }
  });

  if (setClauses.length === 0) return getMaintenanceScheduleById(id);

  params.push(id);
  const { rows } = await pool.query(
    `UPDATE maintenance_schedules SET ${setClauses.join(', ')}, updated_at = now() 
     WHERE id = $${params.length} RETURNING *`,
    params
  );

  return rows[0] || null;
}

/**
 * Get maintenance schedule by ID
 */
async function getMaintenanceScheduleById(id) {
  const hasNextServiceDate = await hasColumn('maintenance_schedules', 'next_service_date');
  const hasUserId = await hasColumn('maintenance_schedules', 'user_id');
  const ownerCol = (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
  const { rows } = await pool.query(
    `SELECT ms.*, v.vin, v.make, v.model
     FROM maintenance_schedules ms
     INNER JOIN vehicles v ON ms.vehicle_id = v.id
     WHERE ms.id = $1`,
    [id]
  );
  const schedule = rows[0] || null;
  if (!schedule) return null;

  // Normalize fields for mixed schemas to keep controller/UI logic stable.
  if (!hasNextServiceDate) {
    schedule.next_service_date = schedule.next_service_date || schedule.next_due_at || null;
    schedule.next_service_mileage = schedule.next_service_mileage || schedule.next_due_mileage || null;
    schedule.service_name = schedule.service_name || schedule.title || null;
    schedule.service_type = schedule.service_type || schedule.title || null;
  }
  if (!hasUserId) {
    schedule.user_id = schedule.user_id || schedule[ownerCol] || null;
  }
  return schedule;
}

/**
 * Delete maintenance schedule
 */
async function deleteMaintenanceSchedule(id) {
  const { rows } = await pool.query(
    'UPDATE maintenance_schedules SET is_active = false, updated_at = now() WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}

/**
 * Update vehicle mileage and recalculate schedules
 */
async function updateVehicleMileage(vehicleId, newMileage) {
  // Update vehicle mileage
  await pool.query(
    'UPDATE vehicles SET mileage = $1, updated_at = now() WHERE id = $2',
    [newMileage, vehicleId]
  );

  // Recalculate next service dates for schedules that might be affected
  const { rows: schedules } = await pool.query(
    `SELECT * FROM maintenance_schedules 
     WHERE vehicle_id = $1 
     AND next_service_mileage <= $2 + (daily_usage_km * 30)`,
    [vehicleId, newMileage]
  );

  // This would trigger notifications if mileage-based service is approaching
  return schedules;
}

/**
 * Get predefined service templates
 */
function getServiceTemplates() {
  return {
    oil_change: {
      name: 'Oil Change',
      interval_miles: 8000,
      interval_days: 180,
      description: 'Regular engine oil and filter replacement'
    },
    tire_rotation: {
      name: 'Tire Rotation',
      interval_miles: 8000,
      interval_days: 180,
      description: 'Rotate tires for even wear'
    },
    brake_check: {
      name: 'Brake Inspection',
      interval_miles: 12000,
      interval_days: 365,
      description: 'Check brake pads, rotors, and fluid'
    },
    battery_check: {
      name: 'Battery Check',
      interval_miles: 0,
      interval_days: 180,
      description: 'Test battery charge and terminals'
    },
    air_filter: {
      name: 'Air Filter Replacement',
      interval_miles: 15000,
      interval_days: 365,
      description: 'Replace engine air filter'
    },
    transmission: {
      name: 'Transmission Service',
      interval_miles: 30000,
      interval_days: 730,
      description: 'Transmission fluid and filter service'
    },
    cooling_system: {
      name: 'Cooling System Check',
      interval_miles: 24000,
      interval_days: 365,
      description: 'Check coolant, hoses, and radiator'
    }
  };
}

async function getBranchCapacity(branchId, date = null) {
  const targetDate = date || new Date().toISOString().slice(0, 10);
  const { rows } = await pool.query(
    `SELECT * FROM branch_capacity WHERE branch_id = $1 AND date = $2 LIMIT 1`,
    [branchId, targetDate]
  );
  return rows[0] || null;
}

async function createMaintenanceSuggestion(data) {
  const { vehicle_id, branch_id, suggested_date_time, reason, status = 'pending' } = data;
  const { rows } = await pool.query(
    `INSERT INTO maintenance_suggestions (vehicle_id, branch_id, suggested_date_time, reason, status)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [vehicle_id, branch_id, suggested_date_time, reason, status]
  );
  return rows[0];
}

async function listMaintenanceSuggestions(vehicleId) {
  const hasBranches = (await hasColumn('maintenance_suggestions', 'branch_id')) && (await hasTable('service_center_branches'));
  if (!hasBranches) {
    const { rows } = await pool.query(
      `SELECT ms.*, sc.name AS service_center_name, sc.city AS branch_city
       FROM maintenance_suggestions ms
       LEFT JOIN service_centers sc ON sc.id = ms.service_center_id
       WHERE ms.vehicle_id = $1
       ORDER BY ms.suggested_date_time ASC`,
      [vehicleId]
    );
    return rows;
  }
  const { rows } = await pool.query(
    `SELECT ms.*, sc.name AS service_center_name, scb.city AS branch_city
     FROM maintenance_suggestions ms
     INNER JOIN service_center_branches scb ON scb.id = ms.branch_id
     INNER JOIN service_centers sc ON sc.id = scb.service_center_id
     WHERE ms.vehicle_id = $1
     ORDER BY ms.suggested_date_time ASC`,
    [vehicleId]
  );
  return rows;
}

async function reserveBranchSlot(branchId, date = null) {
  const targetDate = date || new Date().toISOString().slice(0, 10);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT id, max_slots, booked_slots
       FROM branch_capacity
       WHERE branch_id = $1 AND date = $2
       FOR UPDATE`,
      [branchId, targetDate]
    );
    const cap = rows[0];
    if (!cap) {
      await client.query('ROLLBACK');
      return { reserved: false, reason: 'no_capacity_profile' };
    }
    if (cap.booked_slots >= cap.max_slots) {
      await client.query('ROLLBACK');
      return { reserved: false, reason: 'full' };
    }
    const { rows: updated } = await client.query(
      `UPDATE branch_capacity
       SET booked_slots = booked_slots + 1, updated_at = now()
       WHERE id = $1
       RETURNING *`,
      [cap.id]
    );
    await client.query('COMMIT');
    return { reserved: true, capacity: updated[0] };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Get maintenance schedules assigned to a service center
 */
async function getAssignedMaintenanceSchedules(serviceCenterId, limit = 20, offset = 0, status = null) {
  const hasAssignedTo = await hasColumn('maintenance_schedules', 'assigned_to');
  const hasStatus = await hasColumn('maintenance_schedules', 'status');
  
  if (!hasAssignedTo) {
    return { schedules: [], total: 0 };
  }

  const params = [serviceCenterId];
  let whereClause = 'ms.assigned_to = $1';

  if (hasStatus && status) {
    params.push(status);
    whereClause += ` AND ms.status = $${params.length}`;
  }

  // Get total count
  const countQuery = `SELECT COUNT(*) as total FROM maintenance_schedules ms
                      WHERE ${whereClause}`;
  const { rows: countRows } = await pool.query(countQuery, params);
  const total = parseInt(countRows[0]?.total || 0);

  // Get paginated results
  params.push(limit, offset);
  const query = `SELECT ms.*, v.vin, v.make, v.model, v.year, u.first_name, u.last_name, u.email, u.phone
                 FROM maintenance_schedules ms
                 INNER JOIN vehicles v ON ms.vehicle_id = v.id
                 INNER JOIN users u ON ms.user_id = u.id
                 WHERE ${whereClause}
                 ORDER BY ms.assigned_date DESC, ms.next_service_date ASC
                 LIMIT $${params.length - 1} OFFSET $${params.length}`;

  const { rows } = await pool.query(query, params);
  return { schedules: rows, total };
}

module.exports = {
  createMaintenanceSchedule,
  getMaintenanceSchedulesForUser,
  getUpcomingMaintenance,
  updateMaintenanceSchedule,
  getMaintenanceScheduleById,
  deleteMaintenanceSchedule,
  updateVehicleMileage,
  getServiceTemplates,
  calculateNextService,
  getBranchCapacity,
  reserveBranchSlot,
  createMaintenanceSuggestion,
  listMaintenanceSuggestions,
  getAssignedMaintenanceSchedules
};
