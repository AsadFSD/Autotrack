const { pool } = require('../config/db');

function formatMember(member) {
  const fullName = `${member.first_name || ''} ${member.last_name || ''}`.trim();
  return {
    member_name: fullName || 'Unknown member',
    role: member.assignment_role || member.member_role || 'technician'
  };
}

function formatRecord(record, members = []) {
  return {
    service_record_id: record.id,
    id: record.id,
    service_type: record.service_type,
    description: record.description || 'No description provided',
    created_at: record.created_at,
    formatted_date: new Date(record.created_at).toISOString(),
    service_center_name: record.service_center_name || 'Unknown service center',
    branch_city: record.branch_city || 'Unknown city',
    assigned_members: members
  };
}

/**
 * Create service record
 */
async function createServiceRecord(data) {
  const { vehicle_id, service_center_id, branch_id, service_type, description, mileage_recorded, cost } = data;

  if (!vehicle_id || !service_center_id || !branch_id) {
    throw new Error('Missing required fields: vehicle_id, service_center_id, branch_id');
  }

  const { rows } = await pool.query(
    `INSERT INTO service_records 
      (vehicle_id, service_center_id, branch_id, service_type, description, mileage_recorded, cost)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [vehicle_id, service_center_id, branch_id, service_type, description.trim(), mileage_recorded, cost]
  );
  return getServiceRecordWithMembers(rows[0].id);
}

/**
 * Get service record by ID
 */
async function getServiceRecordById(id) {
  const { rows } = await pool.query(
    `SELECT sr.*, sc.name as service_center_name, scb.city as branch_city
     FROM service_records sr
     LEFT JOIN service_centers sc ON sr.service_center_id = sc.id
     LEFT JOIN service_center_branches scb ON sr.branch_id = scb.id
     WHERE sr.id = $1`,
    [id]
  );
  if (!rows[0]) return null;
  return formatRecord(rows[0], []);
}

/**
 * List service records for vehicle
 */
async function listServiceRecordsForVehicle(vehicleId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT sr.*, sc.name as service_center_name, scb.city as branch_city
     FROM service_records sr
     LEFT JOIN service_centers sc ON sr.service_center_id = sc.id
     LEFT JOIN service_center_branches scb ON sr.branch_id = scb.id
     WHERE sr.vehicle_id = $1
     ORDER BY sr.created_at DESC
     LIMIT $2 OFFSET $3`,
    [vehicleId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_records WHERE vehicle_id = $1',
    [vehicleId]
  );

  return { records: rows.map((r) => formatRecord(r, [])), total: countRows[0].total };
}

/**
 * List service records for branch
 */
async function listServiceRecordsForBranch(branchId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT sr.*, v.vin, v.make, v.model
     FROM service_records sr
     INNER JOIN vehicles v ON sr.vehicle_id = v.id
     WHERE sr.branch_id = $1
     ORDER BY sr.created_at DESC
     LIMIT $2 OFFSET $3`,
    [branchId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_records WHERE branch_id = $1',
    [branchId]
  );

  return { records: rows.map((r) => formatRecord(r, [])), total: countRows[0].total };
}

/**
 * List service records for service center
 */
async function listServiceRecordsForServiceCenter(serviceCenterId, limit = 50, offset = 0) {
  const { rows } = await pool.query(
    `SELECT sr.*, v.vin, v.make, v.model
     FROM service_records sr
     INNER JOIN vehicles v ON sr.vehicle_id = v.id
     WHERE sr.service_center_id = $1
     ORDER BY sr.created_at DESC
     LIMIT $2 OFFSET $3`,
    [serviceCenterId, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    'SELECT COUNT(*)::int as total FROM service_records WHERE service_center_id = $1',
    [serviceCenterId]
  );

  return { records: rows.map((r) => formatRecord(r, [])), total: countRows[0].total };
}

/**
 * Update service record
 */
async function updateServiceRecord(id, updates) {
  const allowed = ['vehicle_id', 'service_center_id', 'branch_id', 'description', 'mileage_recorded', 'cost', 'service_type'];
  const setClauses = [];
  const params = [];

  Object.entries(updates).forEach(([key, value]) => {
    if (allowed.includes(key)) {
      params.push(value);
      setClauses.push(`${key} = $${params.length}`);
    }
  });

  if (setClauses.length === 0) return getServiceRecordById(id);

  params.push(id);
  const { rows } = await pool.query(
    `UPDATE service_records SET ${setClauses.join(', ')}, updated_at = now() 
     WHERE id = $${params.length} RETURNING *`,
    params
  );

  if (!rows[0]) return null;
  return getServiceRecordWithMembers(rows[0].id);
}

/**
 * Get service record with full details including members
 */
async function getServiceRecordWithMembers(id) {
  const { rows } = await pool.query(
    `SELECT sr.*, sc.name as service_center_name, scb.city as branch_city
     FROM service_records sr
     LEFT JOIN service_centers sc ON sr.service_center_id = sc.id
     LEFT JOIN service_center_branches scb ON sr.branch_id = scb.id
     WHERE sr.id = $1`,
    [id]
  );
  const record = rows[0];
  if (!record) return null;

  const { rows: assignments } = await pool.query(
    `SELECT sra.*, u.first_name, u.last_name, scm.role as member_role, sra.role as assignment_role
     FROM service_record_assignments sra
     INNER JOIN service_center_members scm ON sra.member_id = scm.id
     LEFT JOIN users u ON scm.user_id = u.id
     WHERE sra.service_record_id = $1
     ORDER BY sra.created_at ASC`,
    [id]
  );

  const members = assignments.map(formatMember);
  return formatRecord(record, members);
}

/**
 * Delete service record
 * Also deletes all associated service record assignments
 */
async function deleteServiceRecord(id) {
  // First verify the record exists
  const existingRecord = await getServiceRecordById(id);
  if (!existingRecord) {
    throw new Error('Service record not found');
  }

  // Start transaction-like behavior
  try {
    // Delete associated member assignments first (foreign key constraint)
    await pool.query(
      'DELETE FROM service_record_assignments WHERE service_record_id = $1',
      [id]
    );

    // Delete the service record
    const { rows } = await pool.query(
      'DELETE FROM service_records WHERE id = $1 RETURNING *',
      [id]
    );

    if (!rows[0]) {
      throw new Error('Failed to delete service record');
    }

    return { success: true, deleted_id: id, message: 'Service record deleted successfully' };
  } catch (err) {
    throw new Error(`Failed to delete service record: ${err.message}`);
  }
}

module.exports = {
  createServiceRecord,
  getServiceRecordById,
  listServiceRecordsForVehicle,
  listServiceRecordsForBranch,
  listServiceRecordsForServiceCenter,
  updateServiceRecord,
  getServiceRecordWithMembers,
  deleteServiceRecord
};
