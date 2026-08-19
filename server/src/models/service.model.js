const { pool } = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');

// Helper to build WHERE condition for soft delete support
async function getSoftDeleteWhereClause() {
  const hasSoftDelete = await hasColumn('service_records', 'is_deleted');
  return hasSoftDelete ? 'is_deleted = false' : '1=1'; // 1=1 is always true
}

// Helper to build WHERE condition that combines base condition with soft delete
async function buildWhereWithSoftDelete(baseCondition) {
  const hasSoftDelete = await hasColumn('service_records', 'is_deleted');
  return hasSoftDelete ? `${baseCondition} AND is_deleted = false` : baseCondition;
}

async function ownerColumn() {
  return (await hasColumn('vehicles', 'current_owner_id')) ? 'current_owner_id' : 'owner_id';
}

async function hasBranchSupport() {
  return hasTable('service_center_branches');
}

async function getServiceSchema() {
  const [
    hasServiceDate,
    hasDate,
    hasDescription,
    hasNotes,
    hasPartsReplaced,
    hasTechNotes,
    hasServiceCenterId,
    hasBranchId,
    hasPerformedBy
  ] = await Promise.all([
    hasColumn('service_records', 'service_date'),
    hasColumn('service_records', 'date'),
    hasColumn('service_records', 'description'),
    hasColumn('service_records', 'notes'),
    hasColumn('service_records', 'parts_replaced'),
    hasColumn('service_records', 'technician_notes'),
    hasColumn('service_records', 'service_center_id'),
    hasColumn('service_records', 'branch_id'),
    hasColumn('service_records', 'performed_by')
  ]);

  return {
    hasServiceDate,
    hasDate,
    hasDescription,
    hasNotes,
    hasPartsReplaced,
    hasTechNotes,
    hasServiceCenterId,
    hasBranchId,
    hasPerformedBy
  };
}

function normalizeServiceType(rawType) {
  const value = String(rawType || '').trim().toLowerCase();
  if (!value) return 'maintenance';
  if (['repair', 'maintenance', 'inspection', 'transfer_support', 'maintenance_reminder_followup'].includes(value)) {
    return value;
  }
  if (value.includes('repair') || value.includes('fix')) return 'repair';
  if (value.includes('inspect') || value.includes('check')) return 'inspection';
  if (value.includes('transfer')) return 'transfer_support';
  if (value.includes('reminder') || value.includes('follow')) return 'maintenance_reminder_followup';
  return 'maintenance';
}

async function createServiceRecord(record) {
  const {
    vehicle_id, performed_by,
    service_type, date, service_date, mileage, cost, notes,
    service_center_id, branch_id,
    parts_replaced, technician_notes
  } = record;
  const finalDate = service_date || date;
  const finalServiceType = normalizeServiceType(service_type);
  const schema = await getServiceSchema();
  const columns = ['vehicle_id', 'service_type'];
  const values = [vehicle_id, finalServiceType];

  if (schema.hasPerformedBy) {
    columns.push('performed_by');
    values.push(performed_by);
  }
  if (schema.hasDate) {
    columns.push('date');
    values.push(finalDate || null);
  }
  if (schema.hasServiceDate) {
    columns.push('service_date');
    values.push(finalDate || null);
  }
  columns.push('mileage');
  values.push(mileage ?? null);
  columns.push('cost');
  values.push(cost ?? null);

  if (schema.hasNotes) {
    columns.push('notes');
    values.push(notes || technician_notes || null);
  }
  if (schema.hasDescription) {
    columns.push('description');
    values.push(notes || technician_notes || null);
  }
  if (schema.hasServiceCenterId && service_center_id) {
    columns.push('service_center_id');
    values.push(service_center_id);
  }
  if (schema.hasBranchId && branch_id) {
    columns.push('branch_id');
    values.push(branch_id);
  }
  if (schema.hasPartsReplaced) {
    columns.push('parts_replaced');
    values.push(parts_replaced ?? null);
  }
  if (schema.hasTechNotes) {
    columns.push('technician_notes');
    values.push(technician_notes ?? null);
  }

  const placeholders = values.map((_, idx) => `$${idx + 1}`);
  const { rows } = await pool.query(
    `INSERT INTO service_records (${columns.join(', ')})
     VALUES (${placeholders.join(', ')})
     RETURNING *`,
    values
  );
  return rows[0];
}

async function listServiceRecords(vehicleId, limit = 50, offset = 0) {
  const withBranches = await hasBranchSupport();
  const schema = await getServiceSchema();
  const softDeleteWhere = await buildWhereWithSoftDelete('sr.vehicle_id = $1');
  const orderExpr = schema.hasServiceDate
    ? 'COALESCE(sr.service_date, sr.created_at)'
    : (schema.hasDate ? 'COALESCE(sr.date, sr.created_at)' : 'sr.created_at');
  const descriptionExpr = schema.hasDescription
    ? `COALESCE(sr.description${schema.hasNotes ? ', sr.notes' : ''}, 'No description provided')`
    : (schema.hasNotes ? `COALESCE(sr.notes, 'No description provided')` : `'No description provided'`);
  const scJoin = schema.hasServiceCenterId ? 'LEFT JOIN service_centers sc ON sc.id = sr.service_center_id' : 'LEFT JOIN service_centers sc ON false';
  const branchJoin = (withBranches && schema.hasBranchId)
    ? 'LEFT JOIN service_center_branches scb ON scb.id = sr.branch_id'
    : '';
  const branchCityExpr = (withBranches && schema.hasBranchId) ? 'scb.city' : 'sc.city';

  const { rows } = await pool.query(
    withBranches
      ? `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, ${branchCityExpr} AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE ${softDeleteWhere}
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`
      : `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, sc.city AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
        WHERE ${softDeleteWhere}
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`,
    [vehicleId, limit, offset]
  );
  
  const softDeleteCountWhere = await buildWhereWithSoftDelete('vehicle_id = $1');
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int as total FROM service_records WHERE ${softDeleteCountWhere}`,
    [vehicleId]
  );
  return { records: rows, total: countRows[0].total };
}

async function listAllServiceRecords(limit = 200, offset = 0) {
  const withBranches = await hasBranchSupport();
  const schema = await getServiceSchema();
  const ownerCol = await ownerColumn();
  const orderExpr = schema.hasServiceDate
    ? 'COALESCE(sr.service_date, sr.created_at)'
    : (schema.hasDate ? 'COALESCE(sr.date, sr.created_at)' : 'sr.created_at');
  const descriptionExpr = schema.hasDescription
    ? `COALESCE(sr.description${schema.hasNotes ? ', sr.notes' : ''}, 'No description provided')`
    : (schema.hasNotes ? `COALESCE(sr.notes, 'No description provided')` : `'No description provided'`);
  const scJoin = schema.hasServiceCenterId ? 'LEFT JOIN service_centers sc ON sc.id = sr.service_center_id' : 'LEFT JOIN service_centers sc ON false';
  const branchJoin = (withBranches && schema.hasBranchId)
    ? 'LEFT JOIN service_center_branches scb ON scb.id = sr.branch_id'
    : '';
  const branchCityExpr = (withBranches && schema.hasBranchId) ? 'scb.city' : 'sc.city';
  const softDeleteWhere = await getSoftDeleteWhereClause();

  const { rows } = await pool.query(
    withBranches
      ? `SELECT sr.*,
              json_build_object(
                'id', v.id, 'make', v.make, 'model', v.model,
                'license_plate', v.license_plate, 'owner_id', v.${ownerCol}
              ) AS vehicle,
              sc.name AS service_center_name,
              ${branchCityExpr} AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE ${softDeleteWhere}
        ORDER BY ${orderExpr} DESC
        LIMIT $1 OFFSET $2`
      : `SELECT sr.*,
              json_build_object(
                'id', v.id, 'make', v.make, 'model', v.model,
                'license_plate', v.license_plate, 'owner_id', v.${ownerCol}
              ) AS vehicle,
              sc.name AS service_center_name,
              sc.city AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
        WHERE ${softDeleteWhere}
        ORDER BY ${orderExpr} DESC
        LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  const softDeleteCountWhere = await getSoftDeleteWhereClause();
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int as total FROM service_records WHERE ${softDeleteCountWhere}`
  );
  return { records: rows, total: countRows[0].total };
}

async function listByUser(userId, limit = 20, offset = 0) {
  const withBranches = await hasBranchSupport();
  const schema = await getServiceSchema();
  const ownerCol = await ownerColumn();
  const orderExpr = schema.hasServiceDate
    ? 'COALESCE(sr.service_date, sr.created_at)'
    : (schema.hasDate ? 'COALESCE(sr.date, sr.created_at)' : 'sr.created_at');
  const descriptionExpr = schema.hasDescription
    ? `COALESCE(sr.description${schema.hasNotes ? ', sr.notes' : ''}, 'No description provided')`
    : (schema.hasNotes ? `COALESCE(sr.notes, 'No description provided')` : `'No description provided'`);
  const scJoin = schema.hasServiceCenterId ? 'LEFT JOIN service_centers sc ON sc.id = sr.service_center_id' : 'LEFT JOIN service_centers sc ON false';
  const branchJoin = (withBranches && schema.hasBranchId)
    ? 'LEFT JOIN service_center_branches scb ON scb.id = sr.branch_id'
    : '';
  const branchCityExpr = (withBranches && schema.hasBranchId) ? 'scb.city' : 'sc.city';

  const { rows } = await pool.query(
    withBranches
      ? `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, ${branchCityExpr} AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE v.${ownerCol} = $1
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`
      : `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, sc.city AS branch_city,
              ${descriptionExpr} AS description
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
        WHERE v.${ownerCol} = $1
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int AS total
       FROM service_records sr
       JOIN vehicles v ON v.id = sr.vehicle_id
      WHERE v.${ownerCol} = $1`,
    [userId]
  );
  return { records: rows, total: countRows[0].total };
}

async function getServiceById(id) {
  const withBranches = await hasBranchSupport();
  const schema = await getServiceSchema();
  const ownerCol = await ownerColumn();
  const hasMemberUserId = schema.hasBranchId && (await hasColumn('service_center_members', 'user_id'));
  const hasFirstName = await hasColumn('users', 'first_name');
  const hasLastName = await hasColumn('users', 'last_name');
  const hasName = await hasColumn('users', 'name');
  const descriptionExpr = schema.hasDescription
    ? `COALESCE(sr.description${schema.hasNotes ? ', sr.notes' : ''}, 'No description provided')`
    : (schema.hasNotes ? `COALESCE(sr.notes, 'No description provided')` : `'No description provided'`);
  const scJoin = schema.hasServiceCenterId ? 'LEFT JOIN service_centers sc ON sc.id = sr.service_center_id' : 'LEFT JOIN service_centers sc ON false';
  const branchJoin = (withBranches && schema.hasBranchId)
    ? 'LEFT JOIN service_center_branches scb ON scb.id = sr.branch_id'
    : '';
  const branchCityExpr = (withBranches && schema.hasBranchId) ? 'scb.city' : 'sc.city';
  const memberNameExpr = hasFirstName || hasLastName
    ? `trim(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, ''))`
    : (hasName ? `COALESCE(u.name, 'Unknown')` : `'Unknown'`);
  const softDeleteWhere = await getSoftDeleteWhereClause();
  const { rows } = await pool.query(
    withBranches
      ? `SELECT sr.*,
              json_build_object(
                'id', v.id, 'make', v.make, 'model', v.model,
                'license_plate', v.license_plate, 'owner_id', v.${ownerCol}
              ) AS vehicle,
              sc.name AS service_center_name,
              ${branchCityExpr} AS branch_city,
              ${descriptionExpr} AS description,
              COALESCE((
                SELECT json_agg(
                  json_build_object(
                    'member_name', ${memberNameExpr},
                    'role', sra.role
                  )
                )
                FROM service_record_assignments sra
                INNER JOIN service_center_members scm ON scm.id = sra.member_id
                ${hasMemberUserId ? 'LEFT JOIN users u ON u.id = scm.user_id' : 'LEFT JOIN users u ON false'}
                WHERE sra.service_record_id = sr.id AND sra.credited = true
              ), '[]'::json) AS assigned_members
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE sr.id = $1 AND ${softDeleteWhere}`
      : `SELECT sr.*,
              json_build_object(
                'id', v.id, 'make', v.make, 'model', v.model,
                'license_plate', v.license_plate, 'owner_id', v.${ownerCol}
              ) AS vehicle,
              sc.name AS service_center_name,
              sc.city AS branch_city,
              ${descriptionExpr} AS description,
              '[]'::json AS assigned_members
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
        WHERE sr.id = $1 AND ${softDeleteWhere}`,
    [id]
  );
  return rows[0] || null;
}

async function updateServiceRecord(id, data) {
  const schema = await getServiceSchema();
  const allowed = ['service_type', 'mileage', 'cost'];
  if (schema.hasDate) allowed.push('date');
  if (schema.hasServiceDate) allowed.push('service_date');
  if (schema.hasNotes) allowed.push('notes');
  if (schema.hasDescription) allowed.push('description');
  if (schema.hasPartsReplaced) allowed.push('parts_replaced');
  if (schema.hasTechNotes) allowed.push('technician_notes');
  const fields = []; const params = []; let idx = 1;
  for (const key of allowed) {
    if (data[key] !== undefined) { fields.push(`${key} = $${idx++}`); params.push(data[key]); }
  }
  if (!fields.length) return getServiceById(id);
  params.push(id);
  const { rows } = await pool.query(
    `UPDATE service_records SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, params
  );
  return rows[0];
}

async function deleteServiceRecord(id) {
  // Soft delete: mark as deleted instead of removing record (preserves audit trail)
  const hasSoftDelete = await hasColumn('service_records', 'is_deleted');
  
  if (hasSoftDelete) {
    const { rows } = await pool.query(
      'UPDATE service_records SET is_deleted = true, deleted_at = NOW() WHERE id = $1 RETURNING id',
      [id]
    );
    return rows[0];
  } else {
    // Fallback for schemas without soft delete support
    const { rows } = await pool.query('DELETE FROM service_records WHERE id = $1 RETURNING id', [id]);
    return rows[0];
  }
}

module.exports = {
  createServiceRecord, listServiceRecords, listAllServiceRecords,
  listByUser, getServiceById, updateServiceRecord, deleteServiceRecord
};
