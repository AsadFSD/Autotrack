const branchCapacityModel = require('../models/branchCapacity.model');
const vehicleModel = require('../models/vehicle.model');
const { pool } = require('../config/db');
const { createAndEmitNotification } = require('./notification.controller');

/**
 * Emit maintenance update via Socket.IO
 */
function emitMaintenanceUpdate(req, type, data) {
  try {
    const io = req.app.get('io');
    if (!io) return;

    io.to('admin:feed').emit('maintenance-update', { type, ...data });

    if (data?.vehicle_id) {
      io.to(`vehicle:${data.vehicle_id}`).emit('maintenance-update', { type, ...data });
    }

    console.log(`Emitted maintenance ${type} event`);
  } catch (err) {
    console.error('Error emitting maintenance update:', err);
  }
}

/**
 * Schedule with counter-offer logic
 * POST /maintenance/schedule-with-counter-offer
 */
async function scheduleWithCounterOffer(req, res) {
  try {
    const { vehicle_id, branch_id, preferred_date_time, service_type, customer_location } = req.body;
    const user_id = req.user.id;

    // Verify vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(user_id)) {
      return res.status(403).json({ error: 'Vehicle not found or access denied' });
    }

    const preferredDate = preferred_date_time ? new Date(preferred_date_time) : new Date();

    // Check if preferred slot is available
    const isAvailable = await branchCapacityModel.isSlotAvailable(branch_id, preferredDate);

    if (isAvailable) {
      // Reserve the preferred slot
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

/**
 * Get maintenance suggestions for a vehicle
 * GET /maintenance/suggestions/:vehicle_id
 */
async function getMaintenanceSuggestions(req, res) {
  try {
    const { vehicle_id } = req.params;
    const user_id = req.user.id;

    // Verify vehicle ownership
    const vehicle = await vehicleModel.getVehicleById(vehicle_id);
    const ownerId = vehicle?.current_owner_id || vehicle?.owner_id;
    if (!vehicle || String(ownerId) !== String(user_id)) {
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
 * Accept a maintenance suggestion
 * POST /maintenance/suggestions/:suggestion_id/accept
 */
async function acceptMaintenanceSuggestion(req, res) {
  const client = await pool.connect();
  try {
    const { suggestion_id } = req.params;
    const { user_notes } = req.body;
    const user_id = req.user.id;

    // Get the suggestion to verify vehicle ownership
    const suggestionResult = await client.query(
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

    if (String(ownerId) !== String(user_id)) {
      return res.status(403).json({ error: 'Access denied' });
    }

    await client.query('BEGIN');

    // Accept the suggestion
    const acceptResult = await branchCapacityModel.acceptSuggestion(suggestion_id);
    if (!acceptResult.success) {
      await client.query('ROLLBACK');
      return res.status(400).json({ error: acceptResult.error });
    }

    // Update with user notes if provided
    if (user_notes) {
      await client.query(
        `UPDATE maintenance_suggestions SET user_notes = $1 WHERE id = $2`,
        [user_notes, suggestion_id]
      );
    }

    // Reserve the slot
    const slotReservation = await branchCapacityModel.reserveSlot(
      suggestion.branch_id,
      suggestion.suggested_datetime
    );

    await client.query('COMMIT');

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
        user_id,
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
    await client.query('ROLLBACK');
    console.error('Accept suggestion error:', error);
    res.status(500).json({ error: 'Failed to accept suggestion' });
  } finally {
    client.release();
  }
}

/**
 * Reject a maintenance suggestion
 * POST /maintenance/suggestions/:suggestion_id/reject
 */
async function rejectMaintenanceSuggestion(req, res) {
  try {
    const { suggestion_id } = req.params;
    const { reason } = req.body;
    const user_id = req.user.id;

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

    if (String(ownerId) !== String(user_id)) {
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

module.exports = {
  scheduleWithCounterOffer,
  getMaintenanceSuggestions,
  acceptMaintenanceSuggestion,
  rejectMaintenanceSuggestion
};
