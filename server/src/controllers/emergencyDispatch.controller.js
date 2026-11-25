const emergencyModel = require('../models/emergencyDispatch.model');
const paymentModel = require('../models/payment.model');
const vehicleModel = require('../models/vehicle.model');
const { pool } = require('../config/db');
const { calculateHaversineDistance } = require('../utils/serviceCharges');
const { createAndEmitNotification } = require('./notification.controller');

function emitEmergencyUpdate(req, eventName, dispatch) {
  try {
    const io = req.app.get('io');
    if (!io) return;

    const payload = {
      event: eventName,
      dispatch_id: dispatch.id,
      status: dispatch.status,
      progress_step: dispatch.progress_step,
      mechanic_lat: dispatch.mechanic_lat,
      mechanic_lng: dispatch.mechanic_lng,
      estimated_eta_minutes: dispatch.estimated_eta_minutes,
      distance_km: dispatch.distance_km,
      telemetry: dispatch.telemetry,
      dispatch
    };

    io.emit('emergency_dispatch_update', payload);
    if (dispatch.user_id) {
      io.to(`user:${dispatch.user_id}`).emit('emergency_dispatch_update', payload);
    }
    if (dispatch.service_center_id) {
      io.to(`service-center:${dispatch.service_center_id}`).emit('emergency_dispatch_update', payload);
    }
    console.log(`[Emergency] Emitted event [${eventName}] for dispatch ${dispatch.id} (Step: ${dispatch.progress_step})`);
  } catch (err) {
    console.error('Error emitting emergency event:', err.message);
  }
}

async function getEmergencyCatalog(req, res) {
  try {
    const { distance_km = 3.5, service_center_id } = req.query;
    const dist = parseFloat(distance_km) || 3.5;

    let customServicesMap = null;
    let centerDispatchEnabled = true;

    if (service_center_id) {
      try {
        const { rows } = await pool.query(
          `SELECT id, name, emergency_dispatch_enabled, emergency_services FROM service_centers WHERE id = $1`,
          [service_center_id]
        );
        if (rows.length > 0) {
          if (rows[0].emergency_dispatch_enabled === false) {
            centerDispatchEnabled = false;
          }
          if (Array.isArray(rows[0].emergency_services) && rows[0].emergency_services.length > 0) {
            customServicesMap = new Map();
            rows[0].emergency_services.forEach(s => {
              const k = s.key || s.type;
              if (k) customServicesMap.set(k, s);
            });
          }
        }
      } catch (err) {
        console.warn('Could not query service center custom emergency services:', err.message);
      }
    }

    const items = Object.values(emergencyModel.EMERGENCY_CATALOG)
      .filter(item => {
        if (!customServicesMap) return true;
        const custom = customServicesMap.get(item.key || item.type);
        if (custom && custom.enabled === false) return false;
        return true;
      })
      .map(item => {
        const custom = customServicesMap ? customServicesMap.get(item.key || item.type) : null;
        const baseFee = custom && custom.base_fee !== undefined ? Number(custom.base_fee) : item.base_fee;
        const emergencySurcharge = custom && custom.emergency_surcharge !== undefined ? Number(custom.emergency_surcharge) : item.emergency_surcharge;

        const quote = emergencyModel.calculateEmergencyFee({
          emergencyType: item.type,
          distanceKm: dist
        });

        const finalBaseFee = baseFee !== undefined ? baseFee : quote.base_fee;
        const finalSurcharge = emergencySurcharge !== undefined ? emergencySurcharge : quote.emergency_surcharge;
        const totalFee = finalBaseFee + finalSurcharge + quote.distance_charge + quote.platform_fee;

        return {
          ...item,
          key: item.key || item.type,
          ...quote,
          base_fee: finalBaseFee,
          emergency_surcharge: finalSurcharge,
          total_fee: totalFee
        };
      });

    return res.json({
      success: true,
      emergency_dispatch_enabled: centerDispatchEnabled,
      catalog: items,
      steps: emergencyModel.DISPATCH_STEPS
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function requestEmergencyDispatch(req, res) {
  try {
    const user_id = req.user.id;
    const {
      service_center_id,
      vehicle_id,
      emergency_type = 'other',
      description = '',
      notes = '',
      customer_lat = 31.5204,
      customer_lng = 74.3587,
      customer_address = 'Main Boulevard, Gulberg III, Lahore',
      customer_phone = req.user.phone || '+92 300 1234567',
      payment_method = 'jazzcash',
      payer_account = '',
      payer_name = ''
    } = req.body;

    let vehicle = null;
    if (vehicle_id) {
      vehicle = await vehicleModel.getVehicleById(vehicle_id);
    }

    let targetCenter = null;
    let distanceKm = 3.8;

    if (service_center_id) {
      const { rows } = await pool.query(
        `SELECT id, name, latitude, longitude, phone, address, city, emergency_dispatch_enabled FROM service_centers WHERE id = $1`,
        [service_center_id]
      ).catch(() => ({ rows: [] }));
      if (rows.length > 0) {
        if (rows[0].emergency_dispatch_enabled === false) {
          return res.status(400).json({
            success: false,
            message: `${rows[0].name} has currently disabled emergency roadside dispatch.`
          });
        }
        targetCenter = rows[0];
      }
    }

    if (!targetCenter) {
      const { rows: allCenters } = await pool.query(
        `SELECT id, name, latitude, longitude, phone, address, city 
         FROM service_centers 
         WHERE (status = 'active' OR is_active = true)
           AND (emergency_dispatch_enabled = true OR emergency_dispatch_enabled IS NULL)`
      ).catch(() => ({ rows: [] }));

      if (allCenters.length > 0 && customer_lat && customer_lng) {
        let minDistance = 999999;
        for (const c of allCenters) {
          if (c.latitude && c.longitude) {
            const d = calculateHaversineDistance(customer_lat, customer_lng, c.latitude, c.longitude);
            if (d !== null && d < minDistance) {
              minDistance = d;
              targetCenter = c;
            }
          }
        }
      }
      if (!targetCenter && allCenters.length > 0) {
        targetCenter = allCenters[0];
      }
    }

    if (targetCenter && targetCenter.latitude && targetCenter.longitude && customer_lat && customer_lng) {
      const calcD = calculateHaversineDistance(customer_lat, customer_lng, targetCenter.latitude, targetCenter.longitude);
      if (calcD !== null) {
        distanceKm = Math.round(calcD * 10) / 10;
      }
    }

    const quote = emergencyModel.calculateEmergencyFee({
      emergencyType: emergency_type,
      distanceKm
    });

    const isVisitingOnly = req.body.payment_selection === 'visiting_only' || Number(req.body.total_fee) === 100;
    if (isVisitingOnly) {
      quote.base_fee = 0;
      quote.emergency_surcharge = 0;
      quote.distance_charge = 100;
      quote.platform_fee = 0;
      quote.total_fee = 100;
      quote.title = `Visiting Inspection: ${quote.title || 'Roadside Rescue'}`;
    }

    const transaction_id = paymentModel.generateTxnId(payment_method);
    const payment = await paymentModel.createPaymentRecord({
      user_id,
      booking_type: 'emergency_dispatch',
      service_center_id: targetCenter?.id || null,
      amount: quote.total_fee,
      base_fee: quote.base_fee,
      distance_charge: quote.distance_charge,
      emergency_surcharge: quote.emergency_surcharge,
      platform_fee: quote.platform_fee,
      payment_method,
      payment_gateway: 'simulated',
      transaction_id,
      gateway_reference: `EMERGENCY-AUTH-${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
      status: 'completed',
      payer_account: payer_account || (payment_method === 'card' ? '**** **** **** 4242' : customer_phone),
      payer_name: payer_name || `${req.user.first_name || 'Customer'} ${req.user.last_name || ''}`.trim(),
      metadata: {
        emergency_type,
        vehicle_plate: vehicle?.license_plate || 'Unspecified',
        coordinates: { customer_lat, customer_lng }
      }
    });

    const defaultMechanicName = targetCenter ? `${targetCenter.name} Emergency Unit` : 'AutoTrack Emergency Unit';
    const defaultMechanicPhone = targetCenter?.phone || customer_phone || '+92 300 1234567';
    const defaultVehicleNumber = 'Rapid Emergency Van';

    const dispatch = await emergencyModel.createEmergencyDispatch({
      user_id,
      vehicle_id: vehicle?.id || null,
      service_center_id: targetCenter?.id || null,
      service_center_name: targetCenter?.name || 'AutoTrack Emergency Response',
      service_center_address: targetCenter?.address || 'Authorized Service Network',
      service_center_phone: targetCenter?.phone || defaultMechanicPhone,
      emergency_type,
      title: quote.title,
      description: description || notes,
      customer_lat: parseFloat(customer_lat),
      customer_lng: parseFloat(customer_lng),
      customer_address,
      customer_phone,
      mechanic_name: defaultMechanicName,
      mechanic_phone: defaultMechanicPhone,
      mechanic_avatar: null,
      mechanic_rating: 4.90,
      vehicle_number: defaultVehicleNumber,
      distance_km: quote.distance_km,
      status: 'requested',
      progress_step: 1,
      payment_id: payment.id,
      payment_status: 'paid',
      payment_method
    });

    await pool.query(`UPDATE payments SET booking_id = $1 WHERE id = $2`, [dispatch.id, payment.id]);

    const finalDispatch = {
      ...dispatch,
      service_center_name: dispatch?.service_center_name || targetCenter?.name || 'Toyota Ravi Motors Emergency Unit',
      service_center_phone: dispatch?.service_center_phone || targetCenter?.phone || defaultMechanicPhone,
      service_center_address: dispatch?.service_center_address || targetCenter?.address || 'Authorized Service Network',
      service_center_city: dispatch?.service_center_city || targetCenter?.city || 'Local Region',
      payment_txn_id: transaction_id
    };

    emitEmergencyUpdate(req, 'emergency_requested', finalDispatch);

    await createAndEmitNotification(
      user_id,
      'emergency_requested',
      {
        title: 'Emergency SOS Transmitted',
        message: `Your SOS breakdown request was sent to ${targetCenter?.name || 'the service center'}. Awaiting workshop confirmation and rapid unit dispatch.`,
        data: {
          dispatch_id: dispatch.id,
          phone: dispatch.mechanic_phone
        }
      },
      req
    );

    const enrichedPayment = {
      ...payment,
      service_center_name: targetCenter?.name || 'AutoTrack Central Dispatch',
      service_center_address: targetCenter?.address || 'Authorized Partner Workshop',
      service_center_phone: targetCenter?.phone || defaultMechanicPhone
    };

    return res.status(201).json({
      success: true,
      message: 'Emergency mechanic dispatched successfully',
      dispatch: finalDispatch,
      payment: enrichedPayment
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function getActiveDispatch(req, res) {
  try {
    const user_id = req.user.id;
    const dispatch = await emergencyModel.getActiveDispatchForUser(user_id);

    return res.json({
      success: true,
      active: !!dispatch,
      dispatch
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function getDispatchById(req, res) {
  try {
    const { id } = req.params;
    const dispatch = await emergencyModel.getEmergencyDispatchById(id);

    if (!dispatch) {
      return res.status(404).json({ error: 'Emergency dispatch not found' });
    }

    return res.json({ success: true, dispatch });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function simulateDispatchStep(req, res) {
  try {
    const { id } = req.params;
    const dispatch = await emergencyModel.getEmergencyDispatchById(id);

    if (!dispatch) {
      return res.status(404).json({ error: 'Emergency dispatch not found' });
    }

    let nextStep = (dispatch.progress_step || 2) + 1;
    if (nextStep > 6) nextStep = 6;

    const stepInfo = emergencyModel.DISPATCH_STEPS[nextStep] || emergencyModel.DISPATCH_STEPS[6];
    
    const cLat = parseFloat(dispatch.customer_lat);
    const cLng = parseFloat(dispatch.customer_lng);
    const mLat = parseFloat(dispatch.mechanic_lat);
    const mLng = parseFloat(dispatch.mechanic_lng);

    let newMLat = mLat;
    let newMLng = mLng;
    let newDistance = dispatch.distance_km;
    let newEta = dispatch.estimated_eta_minutes;

    if (nextStep === 3) {
      
      newMLat = mLat + (cLat - mLat) * 0.45;
      newMLng = mLng + (cLng - mLng) * 0.45;
      newDistance = Math.max(0.8, Math.round(dispatch.distance_km * 0.5 * 10) / 10);
      newEta = Math.max(5, Math.round(dispatch.estimated_eta_minutes * 0.5));
    } else if (nextStep === 4) {
      
      newMLat = cLat + 0.0001;
      newMLng = cLng + 0.0001;
      newDistance = 0.0;
      newEta = 0;
    } else if (nextStep === 5) {
      
      newMLat = cLat;
      newMLng = cLng;
      newDistance = 0.0;
      newEta = 0;
    } else if (nextStep === 6) {
      
      newMLat = cLat;
      newMLng = cLng;
      newDistance = 0.0;
      newEta = 0;
    }

    const updated = await emergencyModel.updateDispatchProgress(id, {
      progress_step: nextStep,
      status: stepInfo.key,
      mechanic_lat: newMLat,
      mechanic_lng: newMLng,
      distance_km: newDistance,
      estimated_eta_minutes: newEta,
      telemetry: {
        speed_kmh: nextStep === 3 ? 48 : (nextStep >= 4 ? 0 : 35),
        heading: 95,
        current_status_text: stepInfo.desc
      }
    });

    emitEmergencyUpdate(req, 'step_advanced', updated);

    await createAndEmitNotification(
      updated.user_id,
      'emergency_step_update',
      {
        title: `Mechanic Status: ${stepInfo.label}`,
        message: stepInfo.desc,
        data: {
          dispatch_id: updated.id,
          step: nextStep,
          status: stepInfo.key,
          eta: updated.estimated_eta_minutes
        }
      },
      req
    );

    return res.json({
      success: true,
      message: `Advanced to Step ${nextStep}: ${stepInfo.label}`,
      dispatch: updated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function cancelDispatch(req, res) {
  try {
    const { id } = req.params;
    const { reason = 'Issue resolved or no longer needed' } = req.body;

    const dispatch = await emergencyModel.getEmergencyDispatchById(id);
    if (!dispatch) {
      return res.status(404).json({ error: 'Emergency dispatch not found' });
    }

    const updated = await emergencyModel.updateDispatchProgress(id, {
      status: 'cancelled',
      telemetry: { cancellation_reason: reason, cancelled_at: new Date().toISOString() }
    });

    emitEmergencyUpdate(req, 'cancelled', updated);

    return res.json({ success: true, message: 'Emergency dispatch cancelled', dispatch: updated });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function getDispatchHistory(req, res) {
  try {
    const user_id = req.user.id;
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const offset = (page - 1) * limit;

    const result = await emergencyModel.getUserDispatches(user_id, limit, offset);
    return res.json({
      success: true,
      dispatches: result.dispatches,
      meta: {
        page,
        limit,
        total: result.total,
        total_pages: Math.ceil(result.total / limit)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function getServiceCenterQueue(req, res) {
  try {
    const userRole = String(req.user.role || '').toUpperCase();
    const isService = ['SERVICE_CENTER', 'WORKSHOP'].includes(userRole);
    const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(userRole);

    let serviceCenterIds = [];
    if (req.query.service_center_id) {
      serviceCenterIds.push(req.query.service_center_id);
    } else if (isService) {
      if (req.user.service_center_id) {
        serviceCenterIds.push(req.user.service_center_id);
      }
      try {
        const memberRes = await pool.query(
          `SELECT service_center_id FROM service_center_members WHERE user_id = $1`,
          [req.user.id]
        ).catch(() => ({ rows: [] }));

        for (const row of memberRes.rows) {
          if (row.service_center_id && !serviceCenterIds.includes(row.service_center_id)) {
            serviceCenterIds.push(row.service_center_id);
          }
        }

        const scRes = await pool.query(
          `SELECT id FROM service_centers 
           WHERE owner_user_id = $1 
              OR created_by = $1 
              OR id::text = $2`,
          [req.user.id, req.user.id]
        ).catch(() => ({ rows: [] }));

        for (const row of scRes.rows) {
          if (row.id && !serviceCenterIds.includes(row.id)) {
            serviceCenterIds.push(row.id);
          }
        }
      } catch (lookupErr) { if (lookupErr) undefined; }
    }

    const { status = 'all', search = '', page = 1, limit = 30 } = req.query;
    const pageNum = Math.max(1, parseInt(page) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit) || 30));
    const offset = (pageNum - 1) * limitNum;

    let filterCenterId = null;
    if (req.query.service_center_id && req.query.service_center_id !== 'all') {
      filterCenterId = req.query.service_center_id;
    } else if (req.query.service_center_id === 'all' || isAdmin) {
      filterCenterId = null;
    } else if (serviceCenterIds.length > 0) {
      filterCenterId = serviceCenterIds;
    } else {
      filterCenterId = null;
    }

    const result = await emergencyModel.getServiceCenterDispatches({
      serviceCenterId: filterCenterId,
      status,
      search,
      limit: limitNum,
      offset
    });

    return res.json({
      success: true,
      dispatches: result.dispatches,
      meta: {
        page: pageNum,
        limit: limitNum,
        total: result.total,
        total_pages: Math.ceil(result.total / limitNum)
      }
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

async function updateDispatchStatus(req, res) {
  try {
    const { id } = req.params;
    const {
      status,
      progress_step,
      mechanic_name,
      mechanic_phone,
      vehicle_number,
      estimated_eta_minutes,
      notes
    } = req.body;

    const dispatch = await emergencyModel.getEmergencyDispatchById(id);
    if (!dispatch) {
      return res.status(404).json({ error: 'Emergency dispatch not found' });
    }

    let stepNum = progress_step !== undefined ? parseInt(progress_step) : dispatch.progress_step;
    let statusKey = status || dispatch.status;

    if (status && !progress_step) {
      if (status === 'dispatched') stepNum = 2;
      else if (status === 'en_route') stepNum = 3;
      else if (status === 'arrived') stepNum = 4;
      else if (status === 'in_progress') stepNum = 5;
      else if (status === 'completed') stepNum = 6;
      else if (status === 'cancelled') stepNum = dispatch.progress_step;
    }

    const updates = {
      progress_step: stepNum,
      status: statusKey,
      estimated_eta_minutes: estimated_eta_minutes !== undefined ? parseInt(estimated_eta_minutes) : dispatch.estimated_eta_minutes,
      telemetry: {
        ...(dispatch.telemetry || {}),
        updated_by: req.user.id,
        notes: notes || dispatch.telemetry?.notes
      }
    };

    if (mechanic_name) updates.mechanic_name = mechanic_name;
    if (mechanic_phone) updates.mechanic_phone = mechanic_phone;
    if (vehicle_number) updates.vehicle_number = vehicle_number;

    const updated = await emergencyModel.updateDispatchProgress(id, updates);

    emitEmergencyUpdate(req, 'status_updated', updated);

    const isInitialAccept = dispatch.progress_step === 1 && stepNum >= 2;
    const notifTitle = isInitialAccept 
      ? 'Emergency Unit Dispatched' 
      : `Emergency Status: ${statusKey.toUpperCase()}`;
    const notifMessage = isInitialAccept
      ? `${updated.mechanic_name || 'Emergency Unit'} has accepted your SOS request and rapid van is dispatched.`
      : `Your emergency roadside service has been updated to: ${statusKey.replace('_', ' ')}.`;

    await createAndEmitNotification(
      updated.user_id,
      'emergency_status_update',
      {
        title: notifTitle,
        message: notifMessage,
        data: {
          dispatch_id: updated.id,
          status: statusKey,
          step: stepNum
        }
      },
      req
    );

    return res.json({
      success: true,
      message: 'Dispatch status updated successfully',
      dispatch: updated
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}

module.exports = {
  getEmergencyCatalog,
  requestEmergencyDispatch,
  getActiveDispatch,
  getDispatchById,
  simulateDispatchStep,
  cancelDispatch,
  getDispatchHistory,
  getServiceCenterQueue,
  updateDispatchStatus
};
