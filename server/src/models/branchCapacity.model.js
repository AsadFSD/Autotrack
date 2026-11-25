const { pool } = require('../config/db');
const { calculateServiceCharges } = require('../utils/serviceCharges');

async function getBranchCapacity(branchId, date = null) {
  const targetDate = date ? new Date(date) : new Date();
  const dateStr = targetDate.toISOString().split('T')[0];

  try {
    const { rows } = await pool.query(
      `SELECT * FROM branch_capacity 
       WHERE branch_id = $1 AND capacity_date = $2`,
      [branchId, dateStr]
    );

    if (rows.length > 0) {
      return rows[0];
    }

    return await initializeBranchCapacity(branchId, dateStr);
  } catch (err) { if (err) undefined; }
}

async function initializeBranchCapacity(branchId, date) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO branch_capacity (branch_id, capacity_date, max_slots, booked_slots, maintenance_capacity, high_demand_capacity)
       VALUES ($1, $2, 10, 0, 5, 3)
       ON CONFLICT (branch_id, capacity_date) DO UPDATE SET updated_at = now()
       RETURNING *`,
      [branchId, date]
    );
    return rows[0];
  } catch (err) { if (err) undefined; }
}

async function isSlotAvailable(branchId, dateTime) {
  try {
    const date = new Date(dateTime);
    const dateStr = date.toISOString().split('T')[0];
    
    const capacity = await getBranchCapacity(branchId, dateStr);
    
    if (!capacity) {
      return false;
    }

    return capacity.booked_slots < capacity.max_slots;
  } catch (err) { if (err) undefined; }
}

async function reserveSlot(branchId, dateTime) {
  const client = await pool.connect();
  try {
    const date = new Date(dateTime);
    const dateStr = date.toISOString().split('T')[0];

    await client.query('BEGIN');

    const { rows } = await client.query(
      `SELECT * FROM branch_capacity 
       WHERE branch_id = $1 AND capacity_date = $2
       FOR UPDATE`,
      [branchId, dateStr]
    );

    if (rows.length === 0) {
      
      await client.query(
        `INSERT INTO branch_capacity (branch_id, capacity_date, max_slots, booked_slots, maintenance_capacity, high_demand_capacity)
         VALUES ($1, $2, 10, 1, 5, 3)`,
        [branchId, dateStr]
      );
    } else {
      const capacity = rows[0];
      if (capacity.booked_slots >= capacity.max_slots) {
        await client.query('ROLLBACK');
        return { success: false, message: 'No available slots' };
      }

      await client.query(
        `UPDATE branch_capacity 
         SET booked_slots = booked_slots + 1, updated_at = now()
         WHERE branch_id = $1 AND capacity_date = $2`,
        [branchId, dateStr]
      );
    }

    await client.query('COMMIT');
    return { success: true, message: 'Slot reserved' };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function releaseSlot(branchId, date) {
  const dateStr = date instanceof Date ? date.toISOString().split('T')[0] : date;

  await pool.query(
    `UPDATE branch_capacity 
     SET booked_slots = GREATEST(0, booked_slots - 1), updated_at = now()
     WHERE branch_id = $1 AND capacity_date = $2`,
    [branchId, dateStr]
  );
  return { success: true };
}

async function getCapacityStatus(branchId, startDate, endDate) {
  try {
    const { rows } = await pool.query(
      `SELECT * FROM branch_capacity 
       WHERE branch_id = $1 
       AND capacity_date BETWEEN $2 AND $3
       ORDER BY capacity_date ASC`,
      [branchId, startDate, endDate]
    );
    return rows;
  } catch (err) { if (err) undefined; }
}

async function generateMaintenanceSuggestions(data) {
  const {
    vehicle_id,
    branch_id,
    preferred_datetime,
    service_type = 'maintenance',
    distanceKm = 0
  } = data;

  const suggestions = [];
  const preferredDate = new Date(preferred_datetime);
  const maxSuggestions = 5;
  const maxDaysAhead = 7;

    const branchInfo = await pool.query(
      `SELECT scb.*, sc.name as center_name, sc.trust_level
       FROM service_center_branches scb
       LEFT JOIN service_centers sc ON scb.service_center_id = sc.id
       WHERE scb.id = $1`,
      [branch_id]
    );

    if (branchInfo.rows.length === 0) {
      return { success: false, error: 'Branch not found' };
    }

    const branch = branchInfo.rows[0];

    const candidates = [];
    
    for (let dayOffset = 0; dayOffset < maxDaysAhead; dayOffset++) {
      const candidate = new Date(preferredDate);
      candidate.setDate(candidate.getDate() + dayOffset);
      
      const timeSlots = [
        { hour: 9, minute: 0, label: 'Morning (9:00 AM)' },
        { hour: 12, minute: 0, label: 'Noon (12:00 PM)' },
        { hour: 14, minute: 0, label: 'Afternoon (2:00 PM)' },
        { hour: 16, minute: 0, label: 'Late Afternoon (4:00 PM)' }
      ];

      for (const slot of timeSlots) {
        const slotTime = new Date(candidate);
        slotTime.setHours(slot.hour, slot.minute, 0, 0);
        
        if (slotTime > new Date()) { 
          candidates.push({
            datetime: slotTime,
            label: slot.label,
            dayOffset
          });
        }
      }
    }

    const scoredCandidates = [];
    
    for (const candidate of candidates) {
      const dateStr = candidate.datetime.toISOString().split('T')[0];
      const capacity = await getBranchCapacity(branch_id, dateStr);
      
      if (!capacity) continue;

      const availabilityScore = capacity.max_slots - capacity.booked_slots;
      
      const timeDiff = candidate.datetime - preferredDate;
      const recencyScore = Math.max(0, 100 - (timeDiff / (1000 * 60 * 60))); 
      
      let typeScore = 50;
      if (service_type === 'maintenance' && availabilityScore >= capacity.maintenance_capacity) {
        typeScore = 90;
      } else if (service_type === 'urgent' && availabilityScore >= 2) {
        typeScore = 85;
      } else if (availabilityScore >= capacity.high_demand_capacity) {
        typeScore = 75;
      }

      const distancePenalty = distanceKm ? Math.min(50, distanceKm * 5) : 0;

      const priorityScore = (availabilityScore * 20) + (recencyScore * 60) + (typeScore * 20) - distancePenalty;

      if (availabilityScore > 0 && priorityScore > 0) {
        scoredCandidates.push({
          ...candidate,
          priorityScore: Math.round(priorityScore * 100) / 100,
          availabilityScore,
          capacity
        });
      }
    }

    scoredCandidates.sort((a, b) => b.priorityScore - a.priorityScore);
    const topCandidates = scoredCandidates.slice(0, maxSuggestions);

    for (const candidate of topCandidates) {
      const chargeInfo = calculateServiceCharges(distanceKm);
      const suggestion = await pool.query(
        `INSERT INTO maintenance_suggestions 
         (vehicle_id, branch_id, suggested_datetime, reason, estimated_duration_minutes, priority_score, distance_km, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          vehicle_id,
          branch_id,
          candidate.datetime.toISOString(),
          `${service_type === 'maintenance' ? 'Scheduled maintenance' : 'Service'} available at ${candidate.label}`,
          60, 
          candidate.priorityScore,
          distanceKm,
          'pending'
        ]
      );

      suggestions.push({
        id: suggestion.rows[0].id,
        dateTime: suggestion.rows[0].suggested_datetime,
        label: candidate.label,
        reason: suggestion.rows[0].reason,
        priorityScore: suggestion.rows[0].priority_score,
        availableSlots: candidate.availabilityScore,
        distance: distanceKm,
        distance_km: distanceKm,
        service_charge: chargeInfo.service_charge,
        is_over_4km: chargeInfo.is_over_4km,
        distance_tier: chargeInfo.tier_name,
        service_charge_breakdown: chargeInfo,
        branchName: branch.name,
        estimatedWaitTime: `${candidate.capacity.max_slots - candidate.capacity.booked_slots} slots available`
      });
    }

    return {
      success: true,
      suggestions,
      message: suggestions.length > 0 
        ? `Found ${suggestions.length} alternative time slots`
        : 'No available slots found in the next 7 days'
    };
}

async function acceptSuggestion(suggestionId) {
  const { rows } = await pool.query(
    `UPDATE maintenance_suggestions 
     SET status = 'accepted', accepted_at = now(), updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [suggestionId]
  );
  return { success: true, suggestion: rows[0] };
}

async function rejectSuggestion(suggestionId, reason = null) {
  const { rows } = await pool.query(
    `UPDATE maintenance_suggestions 
     SET status = 'rejected', rejected_at = now(), user_notes = $2, updated_at = now()
     WHERE id = $1
     RETURNING *`,
    [suggestionId, reason]
  );
  return { success: true, suggestion: rows[0] };
}

async function getActiveSuggestions(vehicleId) {
  try {
    const { rows } = await pool.query(
      `SELECT ms.*, scb.city, scb.address, sc.name as center_name, sc.trust_level
       FROM maintenance_suggestions ms
       INNER JOIN service_center_branches scb ON ms.branch_id = scb.id
       INNER JOIN service_centers sc ON scb.service_center_id = sc.id
       WHERE ms.vehicle_id = $1 
       AND ms.status = 'pending'
       AND ms.suggested_datetime > now()
       ORDER BY ms.priority_score DESC`,
      [vehicleId]
    );
    return rows;
  } catch (err) { if (err) undefined; }
}

async function expireOldSuggestions() {
  try {
    await pool.query(
      `UPDATE maintenance_suggestions 
       SET status = 'expired', updated_at = now()
       WHERE status = 'pending' 
       AND created_at < now() - interval '24 hours'`
    );
  } catch (err) { if (err) undefined; }
}

async function getCapacityForecast(branchId, daysAhead = 7) {
  try {
    const today = new Date().toISOString().split('T')[0];
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + daysAhead);
    const futureDateStr = futureDate.toISOString().split('T')[0];

    const { rows } = await pool.query(
      `SELECT 
        capacity_date,
        max_slots,
        booked_slots,
        (max_slots - booked_slots) as available_slots,
        maintenance_capacity,
        high_demand_capacity,
        ROUND(((booked_slots::numeric / max_slots) * 100)::numeric, 2) as utilization_percent
       FROM branch_capacity
       WHERE branch_id = $1
       AND capacity_date BETWEEN $2 AND $3
       ORDER BY capacity_date ASC`,
      [branchId, today, futureDateStr]
    );

    return rows;
  } catch (err) { if (err) undefined; }
}

module.exports = {
  getBranchCapacity,
  initializeBranchCapacity,
  isSlotAvailable,
  reserveSlot,
  releaseSlot,
  getCapacityStatus,
  generateMaintenanceSuggestions,
  acceptSuggestion,
  rejectSuggestion,
  getActiveSuggestions,
  expireOldSuggestions,
  getCapacityForecast
};
