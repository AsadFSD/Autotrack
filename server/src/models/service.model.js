const { pool } = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');

async function getSoftDeleteWhereClause() {
  const hasSoftDelete = await hasColumn('service_records', 'is_deleted');
  return hasSoftDelete ? 'is_deleted = false' : '1=1'; 
}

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
    hasPerformedBy,
    hasTechnicianName
  ] = await Promise.all([
    hasColumn('service_records', 'service_date'),
    hasColumn('service_records', 'date'),
    hasColumn('service_records', 'description'),
    hasColumn('service_records', 'notes'),
    hasColumn('service_records', 'parts_replaced'),
    hasColumn('service_records', 'technician_notes'),
    hasColumn('service_records', 'service_center_id'),
    hasColumn('service_records', 'branch_id'),
    hasColumn('service_records', 'performed_by'),
    hasColumn('service_records', 'technician_name')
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
    hasPerformedBy,
    hasTechnicianName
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
  if (schema.hasTechnicianName && (record.technician_name || record.member_name)) {
    columns.push('technician_name');
    values.push(String(record.technician_name || record.member_name).trim());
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

async function getAssignedMembersExpr() {
  const hasAssignments = await hasTable('service_record_assignments');
  if (!hasAssignments) return `'[]'::json AS assigned_members`;

  const hasMembers = await hasTable('service_center_members');
  const hasMemberUserId = hasMembers && (await hasColumn('service_center_members', 'user_id'));
  const hasFirstName = await hasColumn('users', 'first_name');
  const hasLastName = await hasColumn('users', 'last_name');
  const hasName = await hasColumn('users', 'name');
  const memberNameExpr = hasFirstName || hasLastName
    ? `trim(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, ''))`
    : (hasName ? `COALESCE(u.name, 'Technician')` : `'Technician'`);

  return `COALESCE((
    SELECT json_agg(
      json_build_object(
        'id', sra.id,
        'member_id', sra.member_id,
        'member_name', COALESCE(NULLIF(trim(sra.contribution_notes), ''), NULLIF(${memberNameExpr}, ''), 'Technician'),
        'role', sra.role,
        'notes', sra.contribution_notes
      )
    )
    FROM service_record_assignments sra
    ${hasMembers ? 'INNER JOIN service_center_members scm ON scm.id = sra.member_id' : ''}
    ${hasMemberUserId ? 'LEFT JOIN users u ON u.id = scm.user_id' : (hasMembers ? 'LEFT JOIN users u ON false' : '')}
    WHERE sra.service_record_id = sr.id AND sra.credited = true
  ), '[]'::json) AS assigned_members`;
}

async function listServiceRecords(vehicleId, limit = 50, offset = 0) {
  const withBranches = await hasBranchSupport();
  const schema = await getServiceSchema();
  const assignedMembersExpr = await getAssignedMembersExpr();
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
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE ${softDeleteWhere}
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`
      : `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, sc.city AS branch_city,
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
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
  const assignedMembersExpr = await getAssignedMembersExpr();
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
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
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
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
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
  const assignedMembersExpr = await getAssignedMembersExpr();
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
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
         ${branchJoin}
        WHERE v.${ownerCol} = $1
        ORDER BY ${orderExpr} DESC
        LIMIT $2 OFFSET $3`
      : `SELECT sr.*, v.make, v.model, v.license_plate, sc.name AS service_center_name, sc.city AS branch_city,
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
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
  const assignedMembersExpr = await getAssignedMembersExpr();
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
              ${descriptionExpr} AS description,
              ${assignedMembersExpr}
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
              ${assignedMembersExpr}
         FROM service_records sr
         JOIN vehicles v ON v.id = sr.vehicle_id
         ${scJoin}
        WHERE sr.id = $1 AND ${softDeleteWhere}`,
    [id]
  );
  return rows[0] || null;
}

async function assignTechnicianToRecord(serviceRecordId, { memberId, technicianName, serviceCenterId = null }) {
  const nameToStore = (technicianName || '').trim();

  if (nameToStore) {
    try {
      await pool.query('UPDATE service_records SET technician_name = $1 WHERE id = $2', [nameToStore, serviceRecordId]);
    } catch (e) {
      console.warn('[service.model] Could not update technician_name:', e.message);
    }
  }

  const hasAssignments = await hasTable('service_record_assignments');
  if (!hasAssignments) return null;

  const isUuid = memberId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(memberId);
  let targetMemberId = isUuid ? memberId : null;

  if (!targetMemberId && serviceCenterId) {
    const { rows: existingMembers } = await pool.query(
      `SELECT scm.id FROM service_center_members scm WHERE scm.service_center_id = $1 LIMIT 1`,
      [serviceCenterId]
    );
    if (existingMembers[0]?.id) {
      targetMemberId = existingMembers[0].id;
    }
  }

  if (!targetMemberId && serviceCenterId) {
    const { rows: scRows } = await pool.query(
      `SELECT owner_user_id FROM service_centers WHERE id = $1`,
      [serviceCenterId]
    );
    if (scRows[0]?.owner_user_id) {
      const { rows: createdMember } = await pool.query(
        `INSERT INTO service_center_members (service_center_id, user_id, role, status)
         VALUES ($1, $2, 'technician', 'active')
         ON CONFLICT (service_center_id, user_id) DO UPDATE SET status = 'active'
         RETURNING id`,
        [serviceCenterId, scRows[0].owner_user_id]
      );
      targetMemberId = createdMember[0]?.id;
    }
  }

  if (!targetMemberId) {
    const { rows: anyMember } = await pool.query(
      `SELECT id FROM service_center_members LIMIT 1`
    );
    targetMemberId = anyMember[0]?.id;
  }

  if (targetMemberId) {
    try {
      await pool.query(
        `DELETE FROM service_record_assignments WHERE service_record_id = $1`,
        [serviceRecordId]
      );
      const { rows } = await pool.query(
        `INSERT INTO service_record_assignments (service_record_id, member_id, role, contribution_notes, credited)
         VALUES ($1, $2, 'technician', $3, true)
         RETURNING *`,
        [serviceRecordId, targetMemberId, nameToStore || null]
      );
      return rows[0];
    } catch (assignErr) {
      console.warn('[service.model] Non-fatal assignment failure:', assignErr.message);
    }
  }

  return null;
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
  if (schema.hasTechnicianName) allowed.push('technician_name');
  const fields = []; const params = []; let idx = 1;
  for (const key of allowed) {
    if (data[key] !== undefined) { fields.push(`${key} = $${idx++}`); params.push(data[key]); }
  }
  if (!fields.length) return getServiceById(id);
  params.push(id);
  await pool.query(
    `UPDATE service_records SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`, params
  );
  return getServiceById(id);
}

async function deleteServiceRecord(id) {
  const hasSoftDelete = await hasColumn('service_records', 'is_deleted');
  
  if (hasSoftDelete) {
    const { rows } = await pool.query(
      'UPDATE service_records SET is_deleted = true, deleted_at = NOW() WHERE id = $1 RETURNING id',
      [id]
    );
    return rows[0];
  } else {
    const { rows } = await pool.query('DELETE FROM service_records WHERE id = $1 RETURNING id', [id]);
    return rows[0];
  }
}

module.exports = {
  createServiceRecord, listServiceRecords, listAllServiceRecords,
  listByUser, getServiceById, updateServiceRecord, deleteServiceRecord,
  assignTechnicianToRecord
};
