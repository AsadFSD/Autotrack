const srModel = require('../models/serviceRecord.model');
const memberModel = require('../models/member.model');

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

// ============ SERVICE RECORDS - CRUD ENDPOINTS ============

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
    
    // Allow updating vehicle reference
    if (vehicle_id !== undefined) {
      updates.vehicle_id = vehicle_id;
    }
    
    // Allow updating service center reference
    if (service_center_id !== undefined) {
      updates.service_center_id = service_center_id;
    }
    
    // Allow updating branch reference
    if (branch_id !== undefined) {
      updates.branch_id = branch_id;
    }
    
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

// ============ MEMBER ASSIGNMENTS ============

async function assignMemberToServiceRecord(req, res, next) {
  try {
    const service_record_id = req.params.id || req.body.service_record_id || req.body.serviceRecordId;
    const { member_id, member_ids, role, contribution_notes, contribution_weight } = req.body;

    if (!service_record_id) {
      return res.status(400).json({
        message: 'service_record_id is required'
      });
    }

    const record = await srModel.getServiceRecordById(service_record_id);
    if (!record) {
      return res.status(404).json({ message: 'Service record not found' });
    }

    const validRoles = ['lead', 'technician', 'verifier', 'inspector'];
    const assignedRole = (role && validRoles.includes(role)) ? role : 'technician';
    let weight = contribution_weight ? parseFloat(contribution_weight) : 1.0;
    if (weight <= 0 || weight > 1) weight = 1.0;

    // Handle array of member_ids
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
      return res.status(400).json({
        message: 'member_id or member_ids array is required'
      });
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

// ============ FULL SERVICE RECORD WITH MEMBERS ============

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

/**
 * Delete service record
 * Cascades to delete all associated member assignments
 */
async function deleteServiceRecord(req, res, next) {
  try {
    const { id } = req.params;

    // Verify record exists first
    const record = await srModel.getServiceRecordById(id);
    if (!record) {
      return res.status(404).json({ 
        success: false,
        message: 'Service record not found' 
      });
    }

    // Perform deletion
    const result = await srModel.deleteServiceRecord(id);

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
