const maintenanceModel = require('../models/maintenance.model');
const branchCapacityModel = require('../models/branchCapacity.model');
const vehicleModel = require('../models/vehicle.model');
const { pool } = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');
const { createAndEmitNotification } = require('./notification.controller');
const serviceCenterModel = require('../models/serviceCenter.model');
const { calculateServiceCharges, calculateHaversineDistance } = require('../utils/serviceCharges');

function sanitizeText(text) {
  if (!text) return null;
  
  return text
    .trim()
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function emitMaintenanceUpdate(req, type, schedule) {
  try {
    const io = req.app.get('io');
    if (!io) {
      console.warn('Socket.IO instance not available');
      return;
    }
    
    io.to('admin:feed').emit('maintenance-update', { type, schedule });
    
    if (schedule?.vehicle_id) {
      io.to(`vehicle:${schedule.vehicle_id}`).emit('maintenance-update', { type, schedule });
    }
    
    if (schedule?.user_id) {
      io.to(`user:${schedule.user_id}`).emit('maintenance-update', { type, schedule });
    }
    
    if (schedule?.assigned_to) {
      io.to(`service-center:${schedule.assigned_to}`).emit('maintenance-update', { type, schedule });
    }
    
    console.log(`Emitted maintenance ${type} event for schedule ${schedule?.id}`);
  } catch (err) {
    console.error('Error emitting maintenance event:', err.message);
  }
}

async function notifySelectedServiceCenter(req, schedule, vehicle, centerId) {
  if (!centerId) return;
  const recipients = new Set();

  if (await hasColumn('service_centers', 'owner_user_id')) {
    const { rows } = await pool.query(
      `SELECT owner_user_id FROM service_centers WHERE id = $1 LIMIT 1`,
      [centerId]
    );
    if (rows[0]?.owner_user_id) recipients.add(rows[0].owner_user_id);
  }

  if (await hasTable('service_center_members')) {
    const memberUserColumn = (await hasColumn('service_center_members', 'user_id')) ? 'user_id' : null;
    if (memberUserColumn) {
      const { rows } = await pool.query(
        `SELECT DISTINCT ${memberUserColumn} AS user_id
         FROM service_center_members
         WHERE service_center_id = $1
           AND ${memberUserColumn} IS NOT NULL`,
        [centerId]
      );
      rows.forEach((r) => recipients.add(r.user_id));
    }
  }

  const title = 'New pending maintenance request';
  const message = `${vehicle.make} ${vehicle.model} has a new pending maintenance schedule.`;
  const payload = {
    title,
    message,
    data: {
      schedule_id: schedule.id,
      vehicle_id: vehicle.id,
      service_name: schedule.service_name || schedule.service_type || schedule.title || 'Maintenance',
      status: schedule.status || 'pending',
      assigned_center_id: centerId
    }
  };

  await Promise.all(
    Array.from(recipients).map((recipientId) =>
      createAndEmitNotification(recipientId, 'maintenance_pending', payload, req)
    )
  );
}

async function createMaintenanceSchedule(req, res) {
  try {
    const { vehicle_id, service_name, service_type, description, assigned_to, daily_usage_km, 
            interval_miles, interval_days, last_service_date, last_service_mileage,
            customer_lat, customer_lng, distance_km: passedDistance, service_charge: passedCharge,
            base_inspection_fee = 500 } = req.body;
    
    const user_id = req.user.id;
    const userRole = String(req.user?.role || '').toLowerCase();
    const isPrivileged = ['admin', 'super_admin', 'service_center'].includes(userRole);

    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || (!isPrivileged && String(ownerId) !== String(user_id))) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    let finalAssignedTo = (assigned_to && assigned_to.trim && assigned_to.trim() !== '') ? assigned_to : null;
    if (!finalAssignedTo && userRole === 'service_center') {
      const ownCenter = await serviceCenterModel.findByOwner(user_id);
      if (ownCenter?.id) {
        finalAssignedTo = ownCenter.id;
      }
    }

    if (assigned_to && assigned_to.trim && assigned_to.trim() === '') {
      return res.status(400).json({ error: 'Invalid service center assignment' });
    }

    let calculatedDistance = passedDistance != null ? parseFloat(passedDistance) : null;
    let targetCenter = null;

    if (finalAssignedTo) {
      targetCenter = await serviceCenterModel.findById(finalAssignedTo);
      if (targetCenter && targetCenter.latitude && targetCenter.longitude && customer_lat != null && customer_lng != null) {
        calculatedDistance = calculateHaversineDistance(customer_lat, customer_lng, targetCenter.latitude, targetCenter.longitude);
      }
    }

    if (calculatedDistance === null && passedDistance != null) {
      calculatedDistance = parseFloat(passedDistance);
    }

    const finalDistance = Math.max(0, calculatedDistance || 0);
    const chargeBreakdown = calculateServiceCharges(finalDistance, { baseInspectionFee: parseFloat(base_inspection_fee) || 500 });
    const finalServiceCharge = passedCharge != null ? parseFloat(passedCharge) : chargeBreakdown.service_charge;
    const finalEstimatedCost = chargeBreakdown.total_estimated_fee;

    const schedule = await maintenanceModel.createMaintenanceSchedule({
      user_id: ownerId || user_id,
      vehicle_id,
      service_name,
      service_type: service_type || 'custom',
      description: sanitizeText(description),
      assigned_to: finalAssignedTo,
      daily_usage_km: daily_usage_km || 0,
      interval_miles,
      interval_days,
      last_service_date,
      last_service_mileage,
      status: 'pending',
      distance_km: finalDistance,
      service_charge: finalServiceCharge,
      estimated_cost: finalEstimatedCost,
      customer_lat: customer_lat != null ? parseFloat(customer_lat) : null,
      customer_lng: customer_lng != null ? parseFloat(customer_lng) : null,
      charge_breakdown: chargeBreakdown
    });

    if (!schedule) {
      return res.status(500).json({ error: 'Failed to create maintenance schedule' });
    }

    if (assigned_to && assigned_to.trim && assigned_to.trim() !== '') {
      try {
        await notifySelectedServiceCenter(req, schedule, vehicle, assigned_to);
      } catch (notifyErr) { if (notifyErr) undefined; }
    }

    emitMaintenanceUpdate(req, 'created', schedule);
    res.status(201).json({ schedule });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getMaintenanceSchedules(req, res) {
  try {
    const user_id = req.user.id;
    const role = req.user.role;
    const { vehicle_id } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const result = await maintenanceModel.getMaintenanceSchedulesForUser(user_id, vehicle_id || null, limit, offset, role);
    const schedules = result.schedules || [];
    const total = result.total || 0;
    const totalPages = Math.ceil(total / limit);

    res.json({
      schedules,
      meta: { page, limit, total, totalPages }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getMaintenanceScheduleById(req, res) {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    const scheduleUser = schedule?.user_id || schedule?.owner_id || schedule?.current_owner_id;
    const userRole = String(req.user?.role || '').toUpperCase();
    const isPrivilegedAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(userRole);
    const isScheduleOwner = scheduleUser && String(scheduleUser) === String(user_id);

    if (!isPrivilegedAdmin) {
      if (userRole === 'SERVICE_CENTER') {
        let hasAccess = false;
        if (schedule.assigned_to) {
          const hasMembers = await hasTable('service_center_members');
          const memberJoin = hasMembers ? 'LEFT JOIN service_center_members scm ON scm.service_center_id = sc.id' : '';
          const memberCond = hasMembers ? 'OR scm.user_id = $2' : '';
          const scCheck = await pool.query(
            `SELECT 1 FROM service_centers sc
             ${memberJoin}
             WHERE sc.id = $1 AND (sc.owner_user_id = $2 ${memberCond})
             LIMIT 1`,
            [schedule.assigned_to, user_id]
          );
          if (scCheck.rows.length > 0) {
            hasAccess = true;
          }
        }
        if (!hasAccess) {
          return res.status(403).json({ 
            error: 'This maintenance schedule is assigned to a different service center.',
            assigned_center_name: schedule.service_center_name || schedule.assigned_center_name || 'another service center'
          });
        }
      } else if (!isScheduleOwner) {
        return res.status(403).json({ error: 'Schedule not found or access denied' });
      }
    }

    res.json({ schedule });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getUpcomingMaintenance(req, res) {
  try {
    const user_id = req.user.id;
    const daysAhead = parseInt(req.query.days) || 30;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const result = await maintenanceModel.getUpcomingMaintenance(user_id, daysAhead, limit, offset);
    const reminders = result.reminders || [];
    const total = result.total || reminders.length;
    const totalPages = Math.ceil(total / limit);

    res.json({
      data: reminders,
      meta: { page, limit, total, totalPages }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function updateMaintenanceSchedule(req, res) {
  try {
    const { id } = req.params;
    const updates = req.body;
    const user_id = req.user.id;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    const scheduleUser = schedule?.user_id || schedule?.owner_id;
    if (!schedule || (scheduleUser && String(scheduleUser) !== String(user_id))) {
      return res.status(403).json({ error: 'Schedule not found or access denied' });
    }

    const updated = await maintenanceModel.updateMaintenanceSchedule(id, updates);
    emitMaintenanceUpdate(req, 'updated', updated);
    res.json(updated);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function deleteMaintenanceSchedule(req, res) {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    const scheduleUser = schedule?.user_id || schedule?.owner_id;
    if (!schedule || (scheduleUser && String(scheduleUser) !== String(user_id))) {
      return res.status(403).json({ error: 'Schedule not found or access denied' });
    }

    await maintenanceModel.deleteMaintenanceSchedule(id);
    emitMaintenanceUpdate(req, 'deleted', { id, vehicle_id: schedule?.vehicle_id, user_id: schedule?.user_id });
    res.json({ message: 'Maintenance schedule deleted' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function completeService(req, res) {
  try {
    const { id } = req.params;
    const { 
      service_date, 
      performed_date,
      service_mileage, 
      mileage, 
      cost, 
      service_type, 
      notes, 
      invoice_url,
      technician_name 
    } = req.body;
    const user_id = req.user.id;
    const userRole = String(req.user?.role || '').toUpperCase();
    const isPrivilegedAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(userRole);

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    if (!schedule) {
      return res.status(404).json({ error: 'Maintenance schedule not found' });
    }

    const scheduleUser = schedule?.user_id || schedule?.owner_id || schedule?.current_owner_id;
    const isScheduleOwner = scheduleUser && String(scheduleUser) === String(user_id);

    let isAuthorized = isPrivilegedAdmin || isScheduleOwner;
    let userAssignedServiceCenterId = null;

    if (!isAuthorized && userRole === 'SERVICE_CENTER') {
      const hasMembers = await hasTable('service_center_members');
      const memberSubquery = hasMembers 
        ? `UNION SELECT service_center_id FROM service_center_members WHERE user_id = $1`
        : '';
      const scRes = await pool.query(
        `SELECT id FROM service_centers WHERE owner_user_id = $1 ${memberSubquery} LIMIT 1`,
        [user_id]
      );
      if (scRes.rows[0]?.id) {
        userAssignedServiceCenterId = scRes.rows[0].id;
      }

      if (schedule.assigned_to) {
        if (userAssignedServiceCenterId && String(schedule.assigned_to) === String(userAssignedServiceCenterId)) {
          isAuthorized = true;
        } else if (hasMembers) {
          const scCheck = await pool.query(
            `SELECT 1 FROM service_center_members WHERE service_center_id = $1 AND user_id = $2 LIMIT 1`,
            [schedule.assigned_to, user_id]
          );
          if (scCheck.rows.length > 0) isAuthorized = true;
        }
      } else {
        isAuthorized = true;
      }
    }

    if (!isAuthorized) {
      return res.status(403).json({ error: 'Access denied: You are not authorized to complete this maintenance schedule.' });
    }

    const currentStatus = String(schedule.status || '').toLowerCase();
    if (currentStatus === 'completed') {
      return res.json({
        message: 'Maintenance schedule is already marked as completed',
        already_completed: true,
        schedule
      });
    }

    const completedMileage = Number(service_mileage || mileage || 0);
    const completedDate = service_date || performed_date || new Date().toISOString().split('T')[0];
    const completedCost = Number(cost || schedule.estimated_cost || 0);
    const completedNotes = sanitizeText(notes || schedule.description || 'Periodic maintenance performed as scheduled.');
    const completedServiceType = sanitizeText(service_type || schedule.service_type || schedule.service_name || 'Scheduled Maintenance');
    const finalCenterId = schedule.assigned_to || userAssignedServiceCenterId || null;

    if (schedule.vehicle_id && completedMileage > 0) {
      await pool.query(
        `UPDATE vehicles 
         SET mileage = GREATEST(COALESCE(mileage, 0), $1) 
         WHERE id = $2`,
        [completedMileage, schedule.vehicle_id]
      );
    }

    let serviceRecord = null;
    if (schedule.vehicle_id) {
      const existingRecord = await pool.query(
        `SELECT id FROM service_records 
         WHERE vehicle_id = $1 
           AND (service_date = $2 OR date = $2)
           AND (service_type = $3 OR description = $4)
           AND created_at > now() - interval '10 minutes'
         LIMIT 1`,
        [schedule.vehicle_id, completedDate, completedServiceType, completedNotes]
      );

      if (existingRecord.rows.length === 0) {
        const insertRes = await pool.query(
          `INSERT INTO service_records (
            vehicle_id, service_center_id, performed_by, service_type, 
            description, notes, mileage, mileage_recorded, cost, 
            date, service_date, technician_notes, invoice_url
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING *`,
          [
            schedule.vehicle_id,
            finalCenterId,
            user_id,
            completedServiceType,
            completedNotes,
            completedNotes,
            completedMileage,
            completedMileage,
            completedCost,
            completedDate,
            completedDate,
            completedNotes,
            invoice_url || null
          ]
        );
        serviceRecord = insertRes.rows[0];
      } else {
        serviceRecord = existingRecord.rows[0];
      }
    }

    const updates = {
      status: 'completed',
      response_status: 'completed',
      last_service_date: completedDate,
      last_service_mileage: completedMileage > 0 ? completedMileage : schedule.last_service_mileage,
      last_performed_mileage: completedMileage > 0 ? completedMileage : schedule.last_performed_mileage
    };

    const updated = await maintenanceModel.updateMaintenanceSchedule(id, updates);
    emitMaintenanceUpdate(req, 'completed', updated);

    if (serviceRecord) {
      const io = req.app.get('io');
      if (io) {
        io.to(`vehicle:${schedule.vehicle_id}`).emit('service-update', { type: 'created', record: serviceRecord });
        if (scheduleUser) io.to(`user:${scheduleUser}`).emit('service-update', { type: 'created', record: serviceRecord });
      }
    }

    if (scheduleUser && String(scheduleUser) !== String(user_id)) {
      try {
        await createAndEmitNotification(
          scheduleUser,
          'service_completed',
          {
            schedule_id: id,
            vehicle_id: schedule.vehicle_id,
            message: `Your maintenance for ${schedule.service_name || 'Vehicle'} has been marked completed by the workshop.`
          },
          req
        );
      } catch (notifErr) {
        console.warn('[completeService] Failed to emit customer notification:', notifErr.message);
      }
    }

    res.json({
      message: 'Service completed, logged to vehicle history, and mileage updated.',
      schedule: updated,
      service_record: serviceRecord
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getServiceTemplates(req, res) {
  try {
    const templates = maintenanceModel.getServiceTemplates();
    res.json(templates);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function updateVehicleMileage(req, res) {
  try {
    const { vehicle_id } = req.params;
    const { mileage } = req.body;
    const user_id = req.user.id;

    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(user_id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    await vehicleModel.updateMileage(vehicle_id, mileage);

    const upcoming = await maintenanceModel.getUpcomingMaintenance(user_id, 30);

    res.json({
      message: 'Mileage updated',
      upcoming_maintenance: upcoming
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function scheduleWithCounterOffer(req, res) {
  try {
    const { vehicle_id, branch_id, preferred_date_time, service_type, customer_location } = req.body;
    
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    const preferredDate = preferred_date_time ? new Date(preferred_date_time) : new Date();

    const isAvailable = await branchCapacityModel.isSlotAvailable(branch_id, preferredDate);

    if (isAvailable) {
      const reservation = await branchCapacityModel.reserveSlot(branch_id, preferredDate);
      
      if (reservation.success) {
        emitMaintenanceUpdate(req, 'preferred-slot-confirmed', {
          vehicle_id,
          branch_id,
          datetime: preferredDate.toISOString(),
          status: 'accepted'
        });

        return res.status(201).json({
          status: 'accepted',
          message: 'Your preferred time slot has been confirmed!',
          confirmation: {
            vehicle_id,
            branch_id,
            datetime: preferredDate.toISOString(),
            confirmation_id: `conf_${Date.now()}`
          }
        });
      }
    }

    const suggestionResult = await branchCapacityModel.generateMaintenanceSuggestions({
      vehicle_id,
      branch_id,
      preferred_datetime: preferredDate,
      service_type: service_type || 'maintenance',
      distanceKm: customer_location?.distance || 0,
      customerLocation: customer_location
    });

    if (suggestionResult.success && suggestionResult.suggestions.length > 0) {
      emitMaintenanceUpdate(req, 'counter-offer-generated', {
        vehicle_id,
        branch_id,
        suggestions_count: suggestionResult.suggestions.length,
        status: 'counter_offer'
      });

      return res.status(200).json({
        status: 'counter_offer',
        message: suggestionResult.message,
        preferred_datetime: preferredDate.toISOString(),
        suggestions: suggestionResult.suggestions
      });
    }

    return res.status(409).json({
      status: 'no_availability',
      message: 'No available slots found in the next 7 days',
      preferred_datetime: preferredDate.toISOString()
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getMaintenanceSuggestions(req, res) {
  try {
    const { vehicle_id } = req.params;
    
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    const suggestions = await branchCapacityModel.getActiveSuggestions(vehicle_id);
    
    res.json({ 
      success: true,
      suggestions,
      count: suggestions.length
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function acceptMaintenanceSuggestion(req, res) {
  try {
    const { suggestion_id } = req.params;
    const { user_notes } = req.body;

    const suggestionResult = await pool.query(
      `SELECT ms.*, v.current_owner_id, v.owner_id
       FROM maintenance_suggestions ms
       INNER JOIN vehicles v ON ms.vehicle_id = v.id
       WHERE ms.id = $1`,
      [suggestion_id]
    );

    if (suggestionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Suggestion not found' });
    }

    const suggestion = suggestionResult.rows[0];
    const ownerId = suggestion.current_owner_id || suggestion.owner_id;

    if (String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const acceptResult = await branchCapacityModel.acceptSuggestion(suggestion_id);
    
    if (!acceptResult.success) {
      return res.status(400).json({ error: acceptResult.error });
    }

    if (user_notes) {
      await pool.query(
        `UPDATE maintenance_suggestions SET user_notes = $1 WHERE id = $2`,
        [user_notes, suggestion_id]
      );
    }

    await branchCapacityModel.reserveSlot(
      suggestion.branch_id,
      suggestion.suggested_datetime
    );

    emitMaintenanceUpdate(req, 'counter-offer-accepted', {
      vehicle_id: suggestion.vehicle_id,
      branch_id: suggestion.branch_id,
      suggestion_id,
      datetime: suggestion.suggested_datetime,
      status: 'accepted'
    });

    const branchInfo = await pool.query(
      `SELECT scb.*, sc.name, sc.id as center_id
       FROM service_center_branches scb
       INNER JOIN service_centers sc ON scb.service_center_id = sc.id
       WHERE scb.id = $1`,
      [suggestion.branch_id]
    );

    if (branchInfo.rows.length > 0) {
      const branch = branchInfo.rows[0];
      await createAndEmitNotification(
        req.user.id,
        'maintenance_scheduled',
        {
          title: 'Maintenance Appointment Confirmed',
          message: `Your appointment at ${branch.name} has been confirmed for ${new Date(suggestion.suggested_datetime).toLocaleDateString()}`,
          data: {
            suggestion_id,
            vehicle_id: suggestion.vehicle_id,
            branch_id: suggestion.branch_id,
            datetime: suggestion.suggested_datetime
          }
        },
        req
      );
    }

    res.json({
      success: true,
      message: 'Maintenance suggestion accepted and appointment confirmed',
      confirmation: {
        suggestion_id,
        datetime: suggestion.suggested_datetime,
        branch_id: suggestion.branch_id,
        confirmation_id: `confirm_${Date.now()}`
      }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function rejectMaintenanceSuggestion(req, res) {
  try {
    const { suggestion_id } = req.params;
    const { reason } = req.body;

    const suggestionResult = await pool.query(
      `SELECT ms.*, v.current_owner_id, v.owner_id
       FROM maintenance_suggestions ms
       INNER JOIN vehicles v ON ms.vehicle_id = v.id
       WHERE ms.id = $1`,
      [suggestion_id]
    );

    if (suggestionResult.rows.length === 0) {
      return res.status(404).json({ error: 'Suggestion not found' });
    }

    const suggestion = suggestionResult.rows[0];
    const ownerId = suggestion.current_owner_id || suggestion.owner_id;

    if (String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    const rejectResult = await branchCapacityModel.rejectSuggestion(suggestion_id, reason);

    if (!rejectResult.success) {
      return res.status(400).json({ error: rejectResult.error });
    }

    emitMaintenanceUpdate(req, 'counter-offer-rejected', {
      vehicle_id: suggestion.vehicle_id,
      suggestion_id,
      reason
    });

    res.json({
      success: true,
      message: 'Maintenance suggestion rejected'
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getAssignedMaintenanceSchedules(req, res) {
  try {
    const user_id = req.user.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const statusFilter = req.query.status || null;

    const hasServiceCenterMembers = await hasTable('service_center_members');
    const hasAssignedTo = await hasColumn('maintenance_schedules', 'assigned_to');

    if (!hasAssignedTo) {
      return res.json({
        data: [],
        meta: { page, limit, total: 0, totalPages: 0 }
      });
    }

    const memberSubquery = hasServiceCenterMembers
      ? `UNION SELECT service_center_id FROM service_center_members WHERE user_id = $1`
      : '';

    const serviceCenterResult = await pool.query(
      `SELECT id AS service_center_id FROM service_centers WHERE owner_user_id = $1
       ${memberSubquery}`,
      [user_id]
    );

    const serviceCenterIds = serviceCenterResult.rows.map(r => r.service_center_id);

    if (serviceCenterIds.length === 0) {
      return res.json({
        data: [],
        meta: { page, limit, total: 0, totalPages: 0 }
      });
    }

    const placeholders = serviceCenterIds.map((_, i) => `$${i + 1}`).join(',');
    
    let countQuery = `SELECT COUNT(*) as total FROM maintenance_schedules ms
                      WHERE ms.assigned_to IN (${placeholders})`;
    const countParams = [...serviceCenterIds];
    
    if (statusFilter) {
      countParams.push(statusFilter);
      countQuery += ` AND ms.status = $${countParams.length}`;
    }

    const { rows: countRows } = await pool.query(countQuery, countParams);
    const total = parseInt(countRows[0]?.total || 0);
    const totalPages = Math.ceil(total / limit);

    let query = `SELECT ms.*, v.vin, v.make, v.model, v.year, u.first_name, u.last_name, u.email, u.phone,
                 sc.name as service_center_name,
                 sc.name as assigned_center_name,
                 sc.address as service_center_address,
                 sc.city as service_center_city,
                 sc.phone as service_center_phone,
                 sc.opening_time as service_center_opening_time,
                 sc.closing_time as service_center_closing_time
                 FROM maintenance_schedules ms
                 LEFT JOIN vehicles v ON ms.vehicle_id = v.id
                 LEFT JOIN users u ON ms.user_id = u.id
                 LEFT JOIN service_centers sc ON ms.assigned_to = sc.id
                 WHERE ms.assigned_to IN (${placeholders})`;
    
    const queryParams = [...serviceCenterIds];
    
    if (statusFilter) {
      queryParams.push(statusFilter);
      query += ` AND ms.status = $${queryParams.length}`;
    }
    
    const limitParamIndex = queryParams.length + 1;
    const offsetParamIndex = queryParams.length + 2;
    queryParams.push(limit, offset);
    
    query += ` ORDER BY ms.assigned_date DESC, ms.next_service_date ASC
              LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}`;

    const { rows: schedules } = await pool.query(query, queryParams);

    res.json({
      data: schedules,
      meta: { page, limit, total, totalPages }
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
}

async function getOverdueMaintenance(req, res) {
  try {
    const user = req.user;
    const role = String(user.role || '').toLowerCase();
    let query = `
      SELECT ms.*, 
             v.make, v.model, v.year, v.license_plate, v.vin, v.mileage as vehicle_mileage,
             sc.name as service_center_name
      FROM maintenance_schedules ms
      JOIN vehicles v ON ms.vehicle_id = v.id
      LEFT JOIN service_centers sc ON ms.assigned_to = sc.id
      WHERE (ms.next_service_date < CURRENT_DATE OR (ms.next_service_mileage IS NOT NULL AND v.mileage >= ms.next_service_mileage))
        AND ms.status NOT IN ('completed', 'cancelled')
    `;
    const params = [];
    if (role === 'owner') {
      params.push(user.id);
      query += ` AND (ms.user_id = $${params.length} OR v.current_owner_id = $${params.length} OR v.owner_id = $${params.length})`;
    } else if (role === 'service_center') {
      const myCenter = await serviceCenterModel.findByOwner(user.id);
      if (myCenter) {
        params.push(myCenter.id);
        query += ` AND ms.assigned_to = $${params.length}`;
      } else {
        params.push(user.id);
        query += ` AND ms.assigned_to = $${params.length}`;
      }
    }
    query += ` ORDER BY ms.next_service_date ASC NULLS FIRST, ms.created_at DESC`;

    const { rows } = await pool.query(query, params);
    res.json({
      success: true,
      data: rows,
      overdue: rows,
      count: rows.length
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
}

async function approveMaintenanceSchedule(req, res) {
  req.body.action = req.body.action || 'accept';
  return respondToSchedule(req, res);
}

async function calculateCharges(req, res) {
  try {
    const data = req.method === 'POST' ? req.body : req.query;
    const { distance_km, customer_lat, customer_lng, service_center_id, branch_id, base_inspection_fee } = data;

    let distance = distance_km !== undefined && distance_km !== null ? parseFloat(distance_km) : null;

    if (distance === null && customer_lat && customer_lng && (service_center_id || branch_id)) {
      if (service_center_id) {
        const center = await serviceCenterModel.findById(service_center_id);
        if (center && center.latitude && center.longitude) {
          distance = calculateHaversineDistance(
            parseFloat(customer_lat),
            parseFloat(customer_lng),
            parseFloat(center.latitude),
            parseFloat(center.longitude)
          );
        }
      } else if (branch_id) {
        const { rows } = await pool.query(`SELECT latitude, longitude FROM service_center_branches WHERE id = $1`, [branch_id]);
        if (rows[0]?.latitude && rows[0]?.longitude) {
          distance = calculateHaversineDistance(
            parseFloat(customer_lat),
            parseFloat(customer_lng),
            parseFloat(rows[0].latitude),
            parseFloat(rows[0].longitude)
          );
        }
      }
    }

    if (distance === null || isNaN(distance)) {
      distance = 0;
    }

    const inspectionFee = base_inspection_fee !== undefined ? parseFloat(base_inspection_fee) : 500;
    const result = calculateServiceCharges(distance, { baseInspectionFee: inspectionFee });

    return res.json({
      success: true,
      ...result
    });
  } catch (err) {
    console.error(err);
  }
}

module.exports = {
  createMaintenanceSchedule,
  getMaintenanceSchedules,
  getMaintenanceScheduleById,
  getUpcomingMaintenance,
  getOverdueMaintenance,
  approveMaintenanceSchedule,
  updateMaintenanceSchedule,
  deleteMaintenanceSchedule,
  completeService,
  getServiceTemplates,
  updateVehicleMileage,
  scheduleWithCounterOffer,
  getMaintenanceSuggestions,
  acceptMaintenanceSuggestion,
  rejectMaintenanceSuggestion,
  getAssignedMaintenanceSchedules,
  respondToSchedule,
  calculateCharges
};

async function respondToSchedule(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { action, notes, proposed_date } = req.body;
    const user = req.user;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    if (!schedule) return res.status(404).json({ error: 'Schedule not found' });

    const role = String(user.role || '').toUpperCase();
    let authorized = role === 'ADMIN';

    const isOwner = String(schedule?.user_id) === String(user.id) || 
                    String(schedule?.vehicle_owner_id) === String(user.id) ||
                    ['OWNER', 'USER', 'CUSTOMER'].includes(role);
    if (!authorized && action === 'reschedule' && isOwner) {
      authorized = true;
    }

    if (!authorized && schedule?.assigned_to) {
      if (String(schedule.assigned_to) === String(user.id)) authorized = true;
      const myCenter = await serviceCenterModel.findByOwner(user.id);
      if (!authorized && myCenter && String(myCenter.id) === String(schedule.assigned_to)) authorized = true;
      if (!authorized) {
        const hasMembers = await hasTable('service_center_members');
        const memberJoin = hasMembers ? 'LEFT JOIN service_center_members scm ON scm.service_center_id = sc.id' : '';
        const memberCond = hasMembers ? 'OR scm.user_id = $2' : '';
        const scCheck = await pool.query(
          `SELECT 1 FROM service_centers sc
           ${memberJoin}
           WHERE sc.id = $1 AND (sc.owner_user_id = $2 ${memberCond})
           LIMIT 1`,
          [schedule.assigned_to, user.id]
        );
        if (scCheck.rows.length > 0) authorized = true;
      }
    }

    if (!authorized) return res.status(403).json({ error: 'Forbidden' });

    const oldValues = { ...schedule };

    const setClauses = [];
    const params = [];
    let idx = 1;

    if (!['accept', 'reject', 'reschedule'].includes(String(action))) {
      return res.status(400).json({ error: 'Invalid action' });
    }

    if (action === 'accept') {
      setClauses.push(`status = $${idx++}`);
      params.push('accepted');
      setClauses.push(`approved_at = $${idx++}`);
      params.push(new Date());
      setClauses.push(`approved_by = $${idx++}`);
      params.push(user.id);
    }

    if (action === 'reject') {
      setClauses.push(`status = $${idx++}`);
      params.push('rejected');
      setClauses.push(`approved_at = $${idx++}`);
      params.push(new Date());
      setClauses.push(`approved_by = $${idx++}`);
      params.push(user.id);
    }

    let cleanDate = proposed_date || req.body.counter_date || req.body.date;
    let cleanTime = req.body.proposed_time || req.body.time || req.body.slot_time || null;

    if (action === 'reschedule') {
      if (!cleanDate) return res.status(400).json({ error: 'Appointment date is required for rescheduling' });

      if (typeof cleanDate === 'string' && cleanDate.includes('T')) {
        const parts = cleanDate.split('T');
        cleanDate = parts[0];
        if (!cleanTime && parts[1]) {
          cleanTime = parts[1].slice(0, 5);
        }
      }

      setClauses.push(`next_service_date = $${idx++}`);
      params.push(cleanDate);

      if (await hasColumn('maintenance_schedules', 'scheduled_date')) {
        setClauses.push(`scheduled_date = $${idx++}`);
        params.push(cleanDate);
      }

      if (cleanTime && await hasColumn('maintenance_schedules', 'scheduled_time')) {
        setClauses.push(`scheduled_time = $${idx++}`);
        params.push(cleanTime);
      }

      if (notes || cleanTime) {
        const timeNote = cleanTime ? ` [Time: ${cleanTime}]` : '';
        const appendNote = notes ? `${notes}${timeNote}` : `Rescheduled slot: ${cleanDate}${timeNote}`;
        setClauses.push(`notes = COALESCE(notes || E'\\n', '') || $${idx++}`);
        params.push(appendNote);
      }

      setClauses.push(`status = $${idx++}`);
      params.push('rescheduled');
    }

    if (!setClauses.length) return res.status(400).json({ error: 'No updates performed' });

    params.push(id);
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE maintenance_schedules SET ${setClauses.join(', ')}, updated_at = now() WHERE id = $${idx} RETURNING *`,
      params
    );

    const updated = rows[0] || null;

    await client.query(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [user.id, `maintenance:${action}`, 'maintenance_schedule', id, JSON.stringify(oldValues), JSON.stringify(updated), req.ip, req.headers['user-agent'] || null]
    );

    await client.query('COMMIT');

    const title = isOwner ? 'Customer Proposed Alternate Date' : `Maintenance request ${action}`;
    const timeFormatted = cleanTime ? ` at ${cleanTime}` : '';
    const message = notes || (action === 'reschedule' ? `Proposed appointment date: ${cleanDate}${timeFormatted}` : `Service center has ${action} the request`);
    const payload = {
      title,
      message,
      data: {
        schedule_id: updated.id,
        vehicle_id: updated.vehicle_id,
        action,
        notes: notes || null,
        proposed_date: proposed_date || cleanDate,
        proposed_time: cleanTime || null
      }
    };

    if (isOwner && updated.assigned_to) {
      try {
        const scInfo = await serviceCenterModel.findById(updated.assigned_to);
        if (scInfo?.owner_user_id) {
          await createAndEmitNotification(scInfo.owner_user_id, 'maintenance_response', payload, req);
        }
      } catch {}
    } else if (updated.user_id) {
      await createAndEmitNotification(updated.user_id, 'maintenance_response', payload, req);
    }

    emitMaintenanceUpdate(req, 'response', updated);
    return res.json(updated);
  } catch (err) {
    console.error(err);
  } finally {
    client.release();
  }
}

module.exports.respondToSchedule = respondToSchedule;
