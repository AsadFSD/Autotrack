const { pool } = require('../config/db');
const { calculateServiceCharges } = require('../utils/serviceCharges');

const EMERGENCY_CATALOG = {
  flat_tire: {
    key: 'flat_tire',
    type: 'flat_tire',
    title: 'Flat Tire Change & Puncture Repair',
    icon: 'Disc',
    base_fee: 600,
    emergency_surcharge: 300,
    description: 'On-site puncture repair, spare tire installation, or air filling with heavy-duty compressor.'
  },
  dead_battery: {
    key: 'dead_battery',
    type: 'dead_battery',
    title: 'Battery Jumpstart & Health Test',
    icon: 'Zap',
    base_fee: 700,
    emergency_surcharge: 350,
    description: 'High-voltage rapid jumpstart pack, alternator output diagnosis, and battery terminal cleaning.'
  },
  engine_overheat: {
    key: 'engine_overheat',
    type: 'engine_overheat',
    title: 'Engine Overheating & Coolant Top-Up',
    icon: 'Flame',
    base_fee: 900,
    emergency_surcharge: 450,
    description: 'Radiator inspection, coolant leak check, system bleeding, and emergency thermal cool-down.'
  },
  brakes_failure: {
    key: 'brakes_failure',
    type: 'brakes_failure',
    title: 'Brake System / Fluid Emergency',
    icon: 'AlertTriangle',
    base_fee: 1000,
    emergency_surcharge: 500,
    description: 'Brake pad emergency inspection, brake fluid bleeding, hydraulic line check for safe towing/driving.'
  },
  fuel_empty: {
    key: 'fuel_empty',
    type: 'fuel_empty',
    title: 'Emergency Fuel Delivery (5 Liters)',
    icon: 'Fuel',
    base_fee: 500,
    emergency_surcharge: 400,
    description: '5 Liters Petrol/Diesel brought directly to your pinned roadside location.'
  },
  towing_breakdown: {
    key: 'towing_breakdown',
    type: 'towing_breakdown',
    title: 'Flatbed Towing & Vehicle Recovery',
    icon: 'Truck',
    base_fee: 1800,
    emergency_surcharge: 700,
    description: 'Heavy hydraulic flatbed tow truck dispatched to transport vehicle to nearest verified workshop.'
  },
  other: {
    key: 'other',
    type: 'other',
    title: 'Roadside Diagnostic & Mechanical Rescue',
    icon: 'Wrench',
    base_fee: 800,
    emergency_surcharge: 400,
    description: 'Full mobile scanner OBD-II diagnosis and emergency roadside electrical/mechanical fixes.'
  }
};

const DISPATCH_STEPS = {
  1: { key: 'requested', label: 'SOS Request Placed', desc: 'Emergency request registered in system. Awaiting unit dispatch.' },
  2: { key: 'dispatched', label: 'Mechanic Unit Assigned', desc: 'Technician unit assigned with onboard diagnostic tools' },
  3: { key: 'en_route', label: 'Mechanic On The Way (Live)', desc: 'Mobile service unit is en route to your live GPS coordinates' },
  4: { key: 'arrived', label: 'Arrived at Your Location', desc: 'Mechanic unit has arrived at vehicle roadside position' },
  5: { key: 'in_progress', label: 'Rescue Service In Progress', desc: 'Active diagnostics and mechanical repair underway' },
  6: { key: 'completed', label: 'Rescue Completed & Verified', desc: 'Issue resolved, digital invoice verified' }
};

function calculateEmergencyFee({
  emergencyType = 'other',
  distanceKm = 3.5,
  platformFee = 100
}) {
  const catalog = EMERGENCY_CATALOG[emergencyType] || EMERGENCY_CATALOG.other;
  const dist = Math.max(0, parseFloat(distanceKm) || 0);
  const distanceCharges = calculateServiceCharges(dist);

  const baseFee = catalog.base_fee;
  const emergencySurcharge = catalog.emergency_surcharge;
  const distanceCharge = distanceCharges.service_charge;
  const platFee = parseFloat(platformFee) || 100;
  const totalFee = baseFee + emergencySurcharge + distanceCharge + platFee;

  return {
    emergency_type: catalog.type,
    title: catalog.title,
    base_fee: baseFee,
    emergency_surcharge: emergencySurcharge,
    distance_charge: distanceCharge,
    platform_fee: platFee,
    total_fee: totalFee,
    distance_km: dist,
    distance_tier: distanceCharges.tier_name,
    estimated_eta_minutes: Math.max(8, Math.round(dist * 3.5 + 6)),
    currency: 'PKR'
  };
}

async function createEmergencyDispatch(data) {
  const {
    user_id,
    vehicle_id = null,
    service_center_id = null,
    emergency_type = 'other',
    title,
    description = '',
    customer_lat,
    customer_lng,
    customer_address = 'Roadside Location',
    customer_phone = '',
    mechanic_name = null,
    mechanic_phone = null,
    mechanic_avatar = null,
    mechanic_rating = 4.90,
    vehicle_number = null,
    distance_km = 3.8,
    payment_id = null,
    payment_status = 'paid',
    payment_method = 'jazzcash',
    status = 'requested',
    progress_step = 1
  } = data;

  const quote = calculateEmergencyFee({
    emergencyType: emergency_type,
    distanceKm: distance_km
  });

  const finalTitle = title || quote.title;

  const isUUID = (str) => typeof str === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str.trim());

  const safeUserId = isUUID(user_id) ? user_id.trim() : null;
  const safeVehicleId = isUUID(vehicle_id) ? vehicle_id.trim() : null;
  const safeServiceCenterId = isUUID(service_center_id) ? service_center_id.trim() : null;

  let safePaymentId = isUUID(payment_id) ? payment_id.trim() : null;
  if (!safePaymentId && payment_id) {
    try {
      const pRes = await pool.query('SELECT id FROM payments WHERE transaction_id = $1 LIMIT 1', [String(payment_id).trim()]);
      if (pRes.rows.length > 0) {
        safePaymentId = pRes.rows[0].id;
      }
    } catch {
    }
  }

  const finalBaseFee = data.base_fee !== undefined ? Number(data.base_fee) : quote.base_fee;
  const finalDistanceCharge = data.distance_charge !== undefined ? Number(data.distance_charge) : quote.distance_charge;
  const finalEmergencySurcharge = data.emergency_surcharge !== undefined ? Number(data.emergency_surcharge) : quote.emergency_surcharge;
  const finalPlatformFee = data.platform_fee !== undefined ? Number(data.platform_fee) : quote.platform_fee;
  const finalTotalFee = data.total_fee !== undefined ? Number(data.total_fee) : (data.total_amount !== undefined ? Number(data.total_amount) : quote.total_fee);

  const angle = Math.random() * Math.PI * 2;
  const deltaDeg = (quote.distance_km / 111); 
  const mechanic_lat = customer_lat ? parseFloat(customer_lat) + deltaDeg * Math.cos(angle) : 31.5204;
  const mechanic_lng = customer_lng ? parseFloat(customer_lng) + deltaDeg * Math.sin(angle) : 74.3587;

  const query = `
    INSERT INTO emergency_dispatches (
      user_id, vehicle_id, service_center_id, emergency_type, title, description,
      status, progress_step, customer_lat, customer_lng, customer_address, customer_phone,
      mechanic_name, mechanic_phone, mechanic_avatar, mechanic_rating, vehicle_number,
      mechanic_lat, mechanic_lng, estimated_eta_minutes, distance_km,
      base_fee, distance_charge, emergency_surcharge, platform_fee, total_fee,
      payment_id, payment_status, payment_method, telemetry,
      service_center_name, service_center_address, service_center_phone, total_amount
    ) VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11, $12,
      $13, $14, $15, $16, $17,
      $18, $19, $20, $21,
      $22, $23, $24, $25, $26,
      $27, $28, $29, $30,
      $31, $32, $33, $34
    )
    RETURNING *
  `;

  const params = [
    safeUserId,
    safeVehicleId,
    safeServiceCenterId,
    emergency_type,
    finalTitle,
    description,
    status,
    progress_step,
    customer_lat,
    customer_lng,
    customer_address,
    customer_phone,
    mechanic_name,
    mechanic_phone,
    mechanic_avatar,
    mechanic_rating,
    vehicle_number,
    mechanic_lat,
    mechanic_lng,
    quote.estimated_eta_minutes,
    quote.distance_km,
    finalBaseFee,
    finalDistanceCharge,
    finalEmergencySurcharge,
    finalPlatformFee,
    finalTotalFee,
    safePaymentId,
    payment_status,
    payment_method,
    JSON.stringify({
      speed_kmh: 42,
      heading: 80,
      tools_onboard: ['OBD-II Pro Scanner', 'Hydraulic 3T Jack', 'Lithium 12V Jump Booster', 'Coolant Reserve', 'Tire Plug Kit'],
      last_ping: new Date().toISOString()
    }),
    data.service_center_name || null,
    data.service_center_address || null,
    data.service_center_phone || null,
    finalTotalFee
  ];

  const { rows } = await pool.query(query, params);
  const created = rows[0];
  const enriched = await getEmergencyDispatchById(created.id);
  return enriched || created;
}

async function getActiveDispatchForUser(userId) {
  try {
    const { rows } = await pool.query(
      `SELECT ed.*, 
              v.make as vehicle_make, v.model as vehicle_model, v.license_plate as vehicle_plate,
              COALESCE(sc.name, ed.service_center_name, 'Toyota Ravi Motors Emergency Unit') as service_center_name, 
              COALESCE(sc.phone, ed.service_center_phone, ed.mechanic_phone, '+92-61-4589008') as service_center_phone,
              COALESCE(sc.address, ed.service_center_address, 'Authorized Service Network') as service_center_address, 
              COALESCE(sc.city, 'Local Region') as service_center_city,
              COALESCE(p.transaction_id, ed.payment_id::text) as payment_txn_id, 
              COALESCE(p.payment_method, ed.payment_method, 'jazzcash') as p_method,
              COALESCE(ed.total_fee, ed.total_amount, 1423) as total_amount
       FROM emergency_dispatches ed
       LEFT JOIN vehicles v ON ed.vehicle_id = v.id
       LEFT JOIN service_centers sc ON ed.service_center_id = sc.id
       LEFT JOIN payments p ON ed.payment_id = p.id
       WHERE ed.user_id = $1 AND ed.status NOT IN ('completed', 'cancelled')
       ORDER BY ed.created_at DESC
       LIMIT 1`,
      [userId]
    );
    return rows[0] || null;
  } catch (err) { if (err) undefined; }
}

async function getEmergencyDispatchById(id) {
  try {
    const { rows } = await pool.query(
      `SELECT ed.*, 
              v.make as vehicle_make, v.model as vehicle_model, v.license_plate as vehicle_plate,
              COALESCE(sc.name, ed.service_center_name, 'Toyota Ravi Motors Emergency Unit') as service_center_name, 
              COALESCE(sc.phone, ed.service_center_phone, ed.mechanic_phone, '+92-61-4589008') as service_center_phone, 
              COALESCE(sc.address, ed.service_center_address, 'Authorized Service Network') as service_center_address,
              COALESCE(sc.city, 'Local Region') as service_center_city,
              u.first_name, u.last_name, u.email as user_email, u.phone as user_registered_phone,
              COALESCE(p.transaction_id, ed.payment_id::text) as payment_txn_id, 
              p.status as payment_status_detail,
              COALESCE(ed.total_fee, ed.total_amount, 1423) as total_amount
       FROM emergency_dispatches ed
       JOIN users u ON ed.user_id = u.id
       LEFT JOIN vehicles v ON ed.vehicle_id = v.id
       LEFT JOIN service_centers sc ON ed.service_center_id = sc.id
       LEFT JOIN payments p ON ed.payment_id = p.id
       WHERE ed.id = $1`,
      [id]
    );
    return rows[0] || null;
  } catch (err) { if (err) undefined; }
}

async function updateDispatchProgress(id, updates = {}) {
  try {
    const {
      progress_step,
      status,
      mechanic_lat,
      mechanic_lng,
      estimated_eta_minutes,
      distance_km,
      mechanic_name,
      mechanic_phone,
      vehicle_number,
      mechanic_avatar,
      telemetry
    } = updates;

    const current = await getEmergencyDispatchById(id);
    if (!current) return null;

    const step = progress_step !== undefined ? parseInt(progress_step) : current.progress_step;
    const statusKey = status || (DISPATCH_STEPS[step]?.key || current.status);
    const eta = estimated_eta_minutes !== undefined ? parseInt(estimated_eta_minutes) : current.estimated_eta_minutes;
    const dist = distance_km !== undefined ? parseFloat(distance_km) : current.distance_km;
    const mLat = mechanic_lat !== undefined ? parseFloat(mechanic_lat) : current.mechanic_lat;
    const mLng = mechanic_lng !== undefined ? parseFloat(mechanic_lng) : current.mechanic_lng;
    const mName = mechanic_name !== undefined ? mechanic_name : current.mechanic_name;
    const mPhone = mechanic_phone !== undefined ? mechanic_phone : current.mechanic_phone;
    const vNum = vehicle_number !== undefined ? vehicle_number : current.vehicle_number;
    const mAvatar = mechanic_avatar !== undefined ? mechanic_avatar : current.mechanic_avatar;

    const mergedTelemetry = telemetry 
      ? { ...(current.telemetry || {}), ...telemetry, last_ping: new Date().toISOString() }
      : { ...(current.telemetry || {}), last_ping: new Date().toISOString() };

    const completedAt = (statusKey === 'completed' || step === 6) ? new Date().toISOString() : current.completed_at;

    const query = `
      UPDATE emergency_dispatches
      SET progress_step = $1,
          status = $2,
          mechanic_lat = $3,
          mechanic_lng = $4,
          estimated_eta_minutes = $5,
          distance_km = $6,
          mechanic_name = $7,
          mechanic_phone = $8,
          vehicle_number = $9,
          mechanic_avatar = $10,
          telemetry = $11,
          completed_at = $12,
          updated_at = now()
      WHERE id = $13
      RETURNING *
    `;

    const params = [
      step,
      statusKey,
      mLat,
      mLng,
      eta,
      dist,
      mName,
      mPhone,
      vNum,
      mAvatar,
      JSON.stringify(mergedTelemetry),
      completedAt,
      id
    ];

    const { rows } = await pool.query(query, params);
    return rows[0] || null;
  } catch (err) { if (err) undefined; }
}

async function getUserDispatches(userId, limit = 20, offset = 0) {
  try {
    const countRes = await pool.query(`SELECT COUNT(*) FROM emergency_dispatches WHERE user_id = $1`, [userId]);
    const total = parseInt(countRes.rows[0]?.count || 0);

    const { rows } = await pool.query(
      `SELECT ed.*, 
              v.make as vehicle_make, v.model as vehicle_model,
              sc.name as service_center_name
       FROM emergency_dispatches ed
       LEFT JOIN vehicles v ON ed.vehicle_id = v.id
       LEFT JOIN service_centers sc ON ed.service_center_id = sc.id
       WHERE ed.user_id = $1
       ORDER BY ed.created_at DESC
       LIMIT $2 OFFSET $3`,
      [userId, limit, offset]
    );

    return { dispatches: rows, total };
  } catch {
    return { dispatches: [], total: 0 };
  }
}

async function getServiceCenterDispatches({ serviceCenterId = null, status = null, search = '', limit = 30, offset = 0 }) {
  try {
    const conditions = [];
    const params = [];
    let pIndex = 1;

    if (serviceCenterId) {
      if (Array.isArray(serviceCenterId) && serviceCenterId.length > 0) {
        conditions.push(`(ed.service_center_id = ANY($${pIndex}::uuid[]) OR ed.service_center_id IS NULL)`);
        params.push(serviceCenterId);
        pIndex++;
      } else if (!Array.isArray(serviceCenterId)) {
        conditions.push(`(ed.service_center_id = $${pIndex} OR ed.service_center_id IS NULL)`);
        params.push(serviceCenterId);
        pIndex++;
      }
    }

    if (status && status !== 'all') {
      if (status === 'active') {
        conditions.push(`ed.status NOT IN ('completed', 'cancelled')`);
      } else {
        conditions.push(`ed.status = $${pIndex}`);
        params.push(status);
        pIndex++;
      }
    } else {
      conditions.push(`ed.status != 'cancelled'`);
    }

    if (search && search.trim()) {
      const sTerm = `%${search.trim().toLowerCase()}%`;
      conditions.push(`(
        LOWER(ed.title) LIKE $${pIndex} OR
        LOWER(ed.customer_address) LIKE $${pIndex} OR
        LOWER(ed.customer_phone) LIKE $${pIndex} OR
        LOWER(COALESCE(u.first_name, '') || ' ' || COALESCE(u.last_name, '')) LIKE $${pIndex} OR
        LOWER(COALESCE(v.license_plate, '')) LIKE $${pIndex} OR
        LOWER(COALESCE(v.vin, '')) LIKE $${pIndex} OR
        LOWER(COALESCE(v.make, '') || ' ' || COALESCE(v.model, '')) LIKE $${pIndex}
      )`);
      params.push(sTerm);
      pIndex++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countQuery = `
      SELECT COUNT(*) 
      FROM emergency_dispatches ed
      LEFT JOIN users u ON ed.user_id = u.id
      LEFT JOIN vehicles v ON ed.vehicle_id = v.id
      ${whereClause}
    `;
    const countRes = await pool.query(countQuery, params);
    const total = parseInt(countRes.rows[0]?.count || 0);

    const queryParams = [...params, limit, offset];
    const dataQuery = `
      SELECT ed.*, 
             u.first_name as customer_first_name, u.last_name as customer_last_name, u.username as customer_username, u.phone as customer_user_phone, u.email as customer_email,
             v.make as vehicle_make, v.model as vehicle_model, v.year as vehicle_year, v.license_plate as vehicle_plate, v.vin as vehicle_vin,
             sc.name as service_center_name, sc.phone as service_center_phone,
             p.transaction_id as payment_txn_id, p.status as payment_status_detail, p.payment_method as payment_channel
      FROM emergency_dispatches ed
      LEFT JOIN users u ON ed.user_id = u.id
      LEFT JOIN vehicles v ON ed.vehicle_id = v.id
      LEFT JOIN service_centers sc ON ed.service_center_id = sc.id
      LEFT JOIN payments p ON ed.payment_id = p.id
      ${whereClause}
      ORDER BY ed.created_at DESC
      LIMIT $${pIndex} OFFSET $${pIndex + 1}
    `;

    const { rows } = await pool.query(dataQuery, queryParams);
    return { dispatches: rows, total };
  } catch {
    return { dispatches: [], total: 0 };
  }
}

module.exports = {
  EMERGENCY_CATALOG,
  DISPATCH_STEPS,
  calculateEmergencyFee,
  createEmergencyDispatch,
  getActiveDispatchForUser,
  getEmergencyDispatchById,
  updateDispatchProgress,
  getUserDispatches,
  getServiceCenterDispatches
};
