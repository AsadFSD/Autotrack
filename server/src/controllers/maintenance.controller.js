const maintenanceModel = require('../models/maintenance.model');
const branchCapacityModel = require('../models/branchCapacity.model');
const vehicleModel = require('../models/vehicle.model');
const { pool } = require('../config/db');
const { hasColumn, hasTable } = require('../utils/schemaCompat');
const { createAndEmitNotification } = require('./notification.controller');
const serviceCenterModel = require('../models/serviceCenter.model');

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

function emitMaintenanceUpdate(req, type, schedule) {
  try {
    const io = req.app.get('io');
    if (!io) {
      console.warn('Socket.IO instance not available');
      return;
    }
    
    // Emit to admin feed
    io.to('admin:feed').emit('maintenance-update', { type, schedule });
    
    // Emit to vehicle subscribers
    if (schedule?.vehicle_id) {
      io.to(`vehicle:${schedule.vehicle_id}`).emit('maintenance-update', { type, schedule });
    }
    
    // Emit to user subscribers
    if (schedule?.user_id) {
      io.to(`user:${schedule.user_id}`).emit('maintenance-update', { type, schedule });
    }
    
    // Emit to assigned service center if applicable
    if (schedule?.assigned_to) {
      io.to(`service-center:${schedule.assigned_to}`).emit('maintenance-update', { type, schedule });
    }
    
    console.log(`Emitted maintenance ${type} event for schedule ${schedule?.id}`);
  } catch (err) {
    console.error('Error emitting maintenance update:', err);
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

/**
 * Create maintenance schedule
 */
async function createMaintenanceSchedule(req, res) {
  try {
    const { vehicle_id, service_name, service_type, description, assigned_to, daily_usage_km, 
            interval_miles, interval_days, last_service_date, last_service_mileage } = req.body;
    
    const user_id = req.user.id;

    // Validate vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(user_id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    if (assigned_to && assigned_to.trim && assigned_to.trim() === '') {
      return res.status(400).json({ error: 'Invalid service center assignment' });
    }

    const schedule = await maintenanceModel.createMaintenanceSchedule({
      user_id,
      vehicle_id,
      service_name,
      service_type: service_type || 'custom',
      description: sanitizeText(description),
      assigned_to: (assigned_to && assigned_to.trim && assigned_to.trim() !== '') ? assigned_to : null,
      daily_usage_km: daily_usage_km || 0,
      interval_miles,
      interval_days,
      last_service_date,
      last_service_mileage,
      status: 'pending'
    });

    if (!schedule) {
      return res.status(500).json({ error: 'Failed to create maintenance schedule' });
    }

    if (assigned_to && assigned_to.trim && assigned_to.trim() !== '') {
      try {
        await notifySelectedServiceCenter(req, schedule, vehicle, assigned_to);
      } catch (notifyErr) {
        console.error('Notification failed (non-blocking):', notifyErr.message);
        // Don't fail the maintenance creation if notification fails
      }
    }

    emitMaintenanceUpdate(req, 'created', schedule);
    res.status(201).json({ schedule });
  } catch (error) {
    console.error('Create maintenance schedule error:', error.message, error.stack);
    res.status(500).json({ error: 'Failed to create maintenance schedule', details: error.message });
  }
}

/**
 * Get maintenance schedules for user
 */
async function getMaintenanceSchedules(req, res) {
  try {
    const user_id = req.user.id;
    const role = req.user.role;
    const { vehicle_id } = req.query;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    console.log(`\n📋 ==== GET MAINTENANCE SCHEDULES ====`);
    console.log(`📋 user_id: ${user_id}`);
    console.log(`📋 role: ${role}`);
    console.log(`📋 vehicle_id: ${vehicle_id || 'NOT PROVIDED'}`);
    console.log(`📋 page: ${page}, limit: ${limit}, offset: ${offset}`);

    const result = await maintenanceModel.getMaintenanceSchedulesForUser(user_id, vehicle_id || null, limit, offset, role);
    const schedules = result.schedules || [];
    const total = result.total || 0;
    const totalPages = Math.ceil(total / limit);

    console.log(`📋 Result: Found ${schedules.length} schedules out of ${total} total`);
    if (schedules.length > 0) {
      console.log(`📋 First schedule:`, schedules[0].id, schedules[0].service_name);
    }
    console.log(`📋 =====================================\n`);

    res.json({
      schedules,
      meta: { page, limit, total, totalPages }
    });
  } catch (error) {
    console.error('❌ Get maintenance schedules error:', error.message);
    res.status(500).json({ error: 'Failed to get maintenance schedules' });
  }
}

/**
 * Get maintenance schedule by ID
 */
async function getMaintenanceScheduleById(req, res) {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    if (!schedule) {
      return res.status(404).json({ error: 'Schedule not found' });
    }

    const scheduleUser = schedule?.user_id || schedule?.owner_id || schedule?.current_owner_id;
    if (scheduleUser && String(scheduleUser) !== String(user_id)) {
      const role = String(req.user?.role || '').toUpperCase();
      if (!['ADMIN', 'SERVICE_CENTER'].includes(role)) {
        return res.status(403).json({ error: 'Schedule not found or access denied' });
      }
    }

    res.json({ schedule });
  } catch (error) {
    console.error('Get maintenance schedule by id error:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance schedule' });
  }
}

/**
 * Get upcoming maintenance reminders
 */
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
    console.error('Get upcoming maintenance error:', error);
    res.status(500).json({ error: 'Failed to get upcoming maintenance' });
  }
}

/**
 * Update maintenance schedule
 */
async function updateMaintenanceSchedule(req, res) {
  try {
    const { id } = req.params;
    const updates = req.body;
    const user_id = req.user.id;

    // Verify ownership
    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    const scheduleUser = schedule?.user_id || schedule?.owner_id;
    if (!schedule || (scheduleUser && String(scheduleUser) !== String(user_id))) {
      return res.status(403).json({ error: 'Schedule not found or access denied' });
    }

    const updated = await maintenanceModel.updateMaintenanceSchedule(id, updates);
    emitMaintenanceUpdate(req, 'updated', updated);
    res.json(updated);
  } catch (error) {
    console.error('Update maintenance schedule error:', error);
    res.status(500).json({ error: 'Failed to update maintenance schedule' });
  }
}

/**
 * Delete maintenance schedule
 */
async function deleteMaintenanceSchedule(req, res) {
  try {
    const { id } = req.params;
    const user_id = req.user.id;

    // Verify ownership
    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    const scheduleUser = schedule?.user_id || schedule?.owner_id;
    if (!schedule || (scheduleUser && String(scheduleUser) !== String(user_id))) {
      return res.status(403).json({ error: 'Schedule not found or access denied' });
    }

    await maintenanceModel.deleteMaintenanceSchedule(id);
    emitMaintenanceUpdate(req, 'deleted', { id, vehicle_id: schedule?.vehicle_id, user_id: schedule?.user_id });
    res.json({ message: 'Maintenance schedule deleted' });
  } catch (error) {
    console.error('Delete maintenance schedule error:', error);
    res.status(500).json({ error: 'Failed to delete maintenance schedule' });
  }
}

/**
 * Mark service as completed
 */
async function completeService(req, res) {
  try {
    const { id } = req.params;
    const { service_date, service_mileage } = req.body;
    const user_id = req.user.id;

    // Verify ownership
    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    const scheduleUser = schedule?.user_id || schedule?.owner_id;
    if (!schedule || (scheduleUser && String(scheduleUser) !== String(user_id))) {
      return res.status(403).json({ error: 'Schedule not found or access denied' });
    }

    // Update with new service date and mileage
    const updates = {
      last_service_date: service_date || new Date().toISOString().split('T')[0],
      last_service_mileage: service_mileage
    };

    const updated = await maintenanceModel.updateMaintenanceSchedule(id, updates);
    emitMaintenanceUpdate(req, 'completed', updated);
    res.json(updated);
  } catch (error) {
    console.error('Complete service error:', error);
    res.status(500).json({ error: 'Failed to complete service' });
  }
}

/**
 * Get service templates
 */
async function getServiceTemplates(req, res) {
  try {
    const templates = maintenanceModel.getServiceTemplates();
    res.json(templates);
  } catch (error) {
    console.error('Get service templates error:', error);
    res.status(500).json({ error: 'Failed to get service templates' });
  }
}

/**
 * Update vehicle mileage and check maintenance
 */
async function updateVehicleMileage(req, res) {
  try {
    const { vehicle_id } = req.params;
    const { mileage } = req.body;
    const user_id = req.user.id;

    // Verify vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(user_id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    // Update mileage
    await vehicleModel.updateMileage(vehicle_id, mileage);

    // Check for upcoming maintenance
    const upcoming = await maintenanceModel.getUpcomingMaintenance(user_id, 30);

    res.json({
      message: 'Mileage updated',
      upcoming_maintenance: upcoming
    });
  } catch (error) {
    console.error('Update vehicle mileage error:', error);
    res.status(500).json({ error: 'Failed to update vehicle mileage' });
  }
}

/**
 * Schedule maintenance with counter-offer if branch is full.
 */
async function scheduleWithCounterOffer(req, res) {
  try {
    const { vehicle_id, branch_id, preferred_date_time, service_type, customer_location } = req.body;
    
    // Verify vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(req.user.id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    const preferredDate = preferred_date_time ? new Date(preferred_date_time) : new Date();

    // Check if preferred slot is available
    const isAvailable = await branchCapacityModel.isSlotAvailable(branch_id, preferredDate);

    if (isAvailable) {
      // Reserve the preferred slot
      const reservation = await branchCapacityModel.reserveSlot(branch_id, preferredDate);
      
      if (reservation.success) {
        // Emit socket event for immediate confirmation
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

    // Preferred slot not available - generate alternatives
    const suggestionResult = await branchCapacityModel.generateMaintenanceSuggestions({
      vehicle_id,
      branch_id,
      preferred_datetime: preferredDate,
      service_type: service_type || 'maintenance',
      distanceKm: customer_location?.distance || 0,
      customerLocation: customer_location
    });

    if (suggestionResult.success && suggestionResult.suggestions.length > 0) {
      // Emit socket event with suggestions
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

    // No availability at all
    return res.status(409).json({
      status: 'no_availability',
      message: 'No available slots found in the next 7 days',
      preferred_datetime: preferredDate.toISOString()
    });
  } catch (error) {
    console.error('Schedule with counter-offer error:', error);
    res.status(500).json({ error: 'Failed to schedule maintenance request' });
  }
}

async function getMaintenanceSuggestions(req, res) {
  try {
    const { vehicle_id } = req.params;
    
    // Verify vehicle ownership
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
    console.error('Get maintenance suggestions error:', error);
    res.status(500).json({ error: 'Failed to fetch maintenance suggestions' });
  }
}

/**
 * Accept a maintenance suggestion and confirm the booking
 */
async function acceptMaintenanceSuggestion(req, res) {
  try {
    const { suggestion_id } = req.params;
    const { user_notes } = req.body;

    // Get the suggestion to verify vehicle ownership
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

    // Accept the suggestion
    const acceptResult = await branchCapacityModel.acceptSuggestion(suggestion_id);
    
    if (!acceptResult.success) {
      return res.status(400).json({ error: acceptResult.error });
    }

    // Update with user notes if provided
    if (user_notes) {
      await pool.query(
        `UPDATE maintenance_suggestions SET user_notes = $1 WHERE id = $2`,
        [user_notes, suggestion_id]
      );
    }

    // Reserve the slot
    const slotReservation = await branchCapacityModel.reserveSlot(
      suggestion.branch_id,
      suggestion.suggested_datetime
    );

    // Emit socket event
    emitMaintenanceUpdate(req, 'counter-offer-accepted', {
      vehicle_id: suggestion.vehicle_id,
      branch_id: suggestion.branch_id,
      suggestion_id,
      datetime: suggestion.suggested_datetime,
      status: 'accepted'
    });

    // Notify service center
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
    console.error('Accept suggestion error:', error);
    res.status(500).json({ error: 'Failed to accept suggestion' });
  }
}

/**
 * Reject a maintenance suggestion
 */
async function rejectMaintenanceSuggestion(req, res) {
  try {
    const { suggestion_id } = req.params;
    const { reason } = req.body;

    // Get the suggestion to verify vehicle ownership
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

    // Reject the suggestion
    const rejectResult = await branchCapacityModel.rejectSuggestion(suggestion_id, reason);

    if (!rejectResult.success) {
      return res.status(400).json({ error: rejectResult.error });
    }

    // Emit socket event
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
    console.error('Reject suggestion error:', error);
    res.status(500).json({ error: 'Failed to reject suggestion' });
  }
}

/**
 * Get maintenance schedules assigned to the user's service center
 */
async function getAssignedMaintenanceSchedules(req, res) {
  try {
    const user_id = req.user.id;
    const role = String(req.user.role || '').toUpperCase();
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;
    const statusFilter = req.query.status || null;

    console.log(`\n📋 ==== GET ASSIGNED MAINTENANCE SCHEDULES ====`);
    console.log(`📋 user_id: ${user_id}`);
    console.log(`📋 role: ${role}`);
    console.log(`📋 statusFilter: ${statusFilter || 'NONE'}`);

    // Check if service_center_members table exists
    const hasServiceCenterMembers = await hasTable('service_center_members');
    const hasAssignedTo = await hasColumn('maintenance_schedules', 'assigned_to');

    if (!hasServiceCenterMembers || !hasAssignedTo) {
      console.log(`📋 ❌ Missing tables/columns. hasServiceCenterMembers=${hasServiceCenterMembers}, hasAssignedTo=${hasAssignedTo}`);
      return res.json({
        data: [],
        meta: { page, limit, total: 0, totalPages: 0 }
      });
    }

    // Check if user is part of a service center
    const serviceCenterResult = await pool.query(
      `SELECT DISTINCT service_center_id FROM service_center_members WHERE user_id = $1`,
      [user_id]
    );

    const serviceCenterIds = serviceCenterResult.rows.map(r => r.service_center_id);
    console.log(`📋 Service centers for user: [${serviceCenterIds.join(', ') || 'NONE'}]`);

    if (serviceCenterIds.length === 0) {
      console.log(`📋 User is not part of any service center`);
      return res.json({
        data: [],
        meta: { page, limit, total: 0, totalPages: 0 }
      });
    }

    // Build placeholders for the IN clause
    const placeholders = serviceCenterIds.map((_, i) => `$${i + 1}`).join(',');
    
    // Build count query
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

    console.log(`📋 Total schedules assigned: ${total}`);

    // Build main query with fresh params array
    let query = `SELECT ms.*, v.vin, v.make, v.model, v.year, u.first_name, u.last_name, u.email, u.phone,
                 sc.name as service_center_name
                 FROM maintenance_schedules ms
                 INNER JOIN vehicles v ON ms.vehicle_id = v.id
                 INNER JOIN users u ON ms.user_id = u.id
                 LEFT JOIN service_centers sc ON ms.assigned_to = sc.id
                 WHERE ms.assigned_to IN (${placeholders})`;
    
    const queryParams = [...serviceCenterIds];
    
    if (statusFilter) {
      queryParams.push(statusFilter);
      query += ` AND ms.status = $${queryParams.length}`;
    }
    
    // Add pagination parameters
    const limitParamIndex = queryParams.length + 1;
    const offsetParamIndex = queryParams.length + 2;
    queryParams.push(limit, offset);
    
    query += ` ORDER BY ms.assigned_date DESC, ms.next_service_date ASC
              LIMIT $${limitParamIndex} OFFSET $${offsetParamIndex}`;

    console.log(`📋 Query:\n${query}`);
    console.log(`📋 Params:`, queryParams);

    const { rows: schedules } = await pool.query(query, queryParams);

    console.log(`📋 Found ${schedules.length} schedules`);
    console.log(`📋 ==========================================\n`);

    res.json({
      data: schedules,
      meta: { page, limit, total, totalPages }
    });
  } catch (error) {
    console.error('❌ Get assigned maintenance schedules error:', error.message);
    res.status(500).json({ error: 'Failed to get assigned maintenance schedules' });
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
    } else if (role === 'service_center' || role === 'service') {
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
    console.error('getOverdueMaintenance error:', err);
    res.status(500).json({ error: 'Failed to get overdue maintenance schedules' });
  }
}

async function approveMaintenanceSchedule(req, res) {
  req.body.action = req.body.action || 'accept';
  return respondToSchedule(req, res);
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
  respondToSchedule
};

/**
 * Respond to a maintenance schedule (accept | reject | reschedule)
 * Only allowed for the assigned service-center (or its members) or admin
 */
async function respondToSchedule(req, res) {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { action, notes, proposed_date } = req.body;
    const user = req.user;

    const schedule = await maintenanceModel.getMaintenanceScheduleById(id);
    if (!schedule) return res.status(404).json({ error: 'Schedule not found' });

    // Authorization: admin or member/owner of assigned service center
    const role = String(user.role || '').toUpperCase();
    let authorized = role === 'ADMIN';

    if (!authorized && schedule?.assigned_to) {
      // If assigned_to stores a user id, allow that user
      if (String(schedule.assigned_to) === String(user.id)) authorized = true;
      const myCenter = await serviceCenterModel.findByOwner(user.id);
      if (!authorized && myCenter && String(myCenter.id) === String(schedule.assigned_to)) authorized = true;
    }

    if (!authorized) return res.status(403).json({ error: 'Forbidden' });

    // Keep an audit of old values
    const oldValues = { ...schedule };

    // Build update clauses depending on action
    const setClauses = [];
    const params = [];
    let idx = 1;

    if (!['accept', 'reject', 'reschedule'].includes(String(action))) {
      return res.status(400).json({ error: 'Invalid action' });
    }

    if (action === 'accept') {
      setClauses.push(`status = $${idx++}`);
      params.push('accepted');
      // approved_at and approved_by if columns exist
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

    if (action === 'reschedule') {
      if (!proposed_date) return res.status(400).json({ error: 'proposed_date required for reschedule' });
      setClauses.push(`next_service_date = $${idx++}`);
      params.push(proposed_date);
      setClauses.push(`status = $${idx++}`);
      params.push('rescheduled');
    }

    // Always update updated_at
    if (!setClauses.length) return res.status(400).json({ error: 'No updates performed' });

    params.push(id);
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE maintenance_schedules SET ${setClauses.join(', ')}, updated_at = now() WHERE id = $${idx} RETURNING *`,
      params
    );

    const updated = rows[0] || null;

    // Insert audit log
    await client.query(
      `INSERT INTO audit_logs (actor_id, action, resource_type, resource_id, old_values, new_values, ip_address, user_agent)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      [user.id, `maintenance:${action}`, 'maintenance_schedule', id, JSON.stringify(oldValues), JSON.stringify(updated), req.ip, req.headers['user-agent'] || null]
    );

    await client.query('COMMIT');

    // Notify schedule owner
    const vehicle = await vehicleModel.getVehicleById(updated.vehicle_id);
    const title = `Maintenance request ${action}`;
    const message = notes || (action === 'reschedule' ? `Proposed new date: ${proposed_date}` : `Service center has ${action} the request`);
    const payload = {
      title,
      message,
      data: {
        schedule_id: updated.id,
        vehicle_id: updated.vehicle_id,
        action,
        notes: notes || null,
        proposed_date: proposed_date || null
      }
    };

    if (updated.user_id) {
      await createAndEmitNotification(updated.user_id, 'maintenance_response', payload, req);
    }

    emitMaintenanceUpdate(req, 'response', updated);
    return res.json(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Respond to schedule error:', err);
    return res.status(500).json({ error: 'Failed to respond to maintenance schedule' });
  } finally {
    client.release();
  }
}

module.exports.respondToSchedule = respondToSchedule;
