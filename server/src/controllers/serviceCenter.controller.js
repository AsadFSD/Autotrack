const sc = require('../models/serviceCenter.model');
const { calculateServiceCharges, enrichCenterWithCharges, calculateHaversineDistance } = require('../utils/serviceCharges');

function safeFloat(v) { const n = parseFloat(v); return isFinite(n) ? n : null; }
function safeInt(v, d) { const n = parseInt(v, 10); return isFinite(n) && n > 0 ? n : d; }

async function nearby(req, res, next) {
  try {
    const lat = safeFloat(req.query.lat);
    const lng = safeFloat(req.query.lng);
    const radius = safeFloat(req.query.radius) || safeFloat(req.query.km) || 50;
    const serviceType = req.query.service_type || null;
    const specialty = req.query.specialty || null;
    if (lat === null || lng === null) return res.status(400).json({ message: 'lat and lng required' });
    const rawResults = await sc.findNearby({ lat, lng, km: radius, serviceType, specialty });
    
    const results = rawResults.map(center => enrichCenterWithCharges(center, lat, lng));

    res.json({ 
      centers: results, 
      count: results.length, 
      lat, 
      lng, 
      radius, 
      service_type: serviceType, 
      specialty,
      pricing_rules: {
        base_zone: '0 - 4 km: FREE visiting / travel charge',
        tier_1: '4 - 6 km: PKR 200 flat service charge',
        tier_2: '6 - 10 km: PKR 200 base + PKR 35/km over 6 km',
        tier_3: '10 - 15 km: PKR 340 base + PKR 45/km over 10 km',
        extended: '> 15 km: PKR 565 base + PKR 55/km over 15 km'
      }
    });
  } catch (err) { next(err); }
}

async function byCity(req, res, next) {
  try {
    const { city } = req.query;
    if (!city) return res.status(400).json({ message: 'city param required' });
    const results = await sc.findByCity(city);
    res.json({ centers: results, count: results.length, city });
  } catch (err) { next(err); }
}

async function cities(req, res, next) {
  try { res.json({ cities: await sc.listCities() }); } catch (err) { next(err); }
}

async function list(req, res, next) {
  try {
    const limit = safeInt(req.query.limit, 50), offset = safeInt(req.query.offset, 0);
    const results = await sc.listAll(limit, offset);
    res.json({ centers: results, count: results.length });
  } catch (err) { next(err); }
}

async function getOne(req, res, next) {
  try {
    const center = await sc.findById(req.params.id);
    if (!center) return res.status(404).json({ message: 'Not found' });
    
    const lat = safeFloat(req.query.lat);
    const lng = safeFloat(req.query.lng);
    const distance = safeFloat(req.query.distance_km);

    let enriched = center;
    if (lat !== null && lng !== null) {
      enriched = enrichCenterWithCharges(center, lat, lng);
    } else if (distance !== null) {
      const charges = calculateServiceCharges(distance);
      enriched = {
        ...center,
        distance_km: distance,
        service_charge: charges.service_charge,
        is_over_4km: charges.is_over_4km,
        distance_tier: charges.tier_name,
        service_charge_breakdown: charges
      };
    }

    res.json({ center: enriched });
  } catch (err) { next(err); }
}

async function calculateCharges(req, res, next) {
  try {
    const distanceKm = safeFloat(req.body.distance_km || req.query.distance_km);
    const customerLat = safeFloat(req.body.customer_lat || req.query.customer_lat);
    const customerLng = safeFloat(req.body.customer_lng || req.query.customer_lng);
    const centerId = req.body.service_center_id || req.query.service_center_id;
    const baseInspectionFee = safeFloat(req.body.base_inspection_fee || req.query.base_inspection_fee) || 500;

    let computedDistance = distanceKm;

    if (computedDistance === null && customerLat !== null && customerLng !== null && centerId) {
      const center = await sc.findById(centerId);
      if (center && center.latitude && center.longitude) {
        computedDistance = calculateHaversineDistance(customerLat, customerLng, center.latitude, center.longitude);
      }
    }

    if (computedDistance === null) {
      computedDistance = 4.5; 
    }

    const breakdown = calculateServiceCharges(computedDistance, { baseInspectionFee });

    res.json({
      success: true,
      data: breakdown
    });
  } catch (err) { next(err); }
}

async function review(req, res, next) {
  try {
    if (!req.user?.id) return res.status(401).json({ message: 'Authentication required' });
    const r = parseFloat(req.body.rating);
    if (!isFinite(r) || r < 1 || r > 5) return res.status(400).json({ message: 'rating must be 1-5' });
    const review = await sc.submitReview({
      serviceCenterId: req.params.id,
      ownerId: req.user.id,
      serviceRecordId: req.body.service_record_id || null,
      rating: r,
      comment: req.body.comment || null
    });
    res.json({ review });
  } catch (err) { next(err); }
}

async function getMine(req, res, next) {
  try {
    let center = await sc.findByOwner(req.user.id);
    if (!center && (req.user?.role === 'service_center' || req.user?.role === 'admin')) {
      const { pool } = require('../config/db');
      if (req.user?.email) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers WHERE lower(email) = lower($1) LIMIT 1",
          [req.user.email]
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
          center = await sc.findById(rows[0].id);
        }
      }
      if (!center) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers WHERE owner_user_id IS NULL ORDER BY created_at ASC LIMIT 1"
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
          center = await sc.findById(rows[0].id);
        }
      }
      if (!center) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers ORDER BY created_at ASC LIMIT 1"
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
          center = await sc.findById(rows[0].id);
        }
      }
    }
    res.json({ center: center || null });
  } catch (err) { next(err); }
}

async function createMine(req, res, next) {
  try {
    const { name, city, address, phone, latitude, longitude, services, specialties, opening_time, closing_time, is_open } = req.body;
    if (!name?.trim()) return res.status(400).json({ message: 'Center name is required' });
    const center = await sc.createCenter({
      name: name.trim(),
      city: city?.trim() || null,
      address: address?.trim() || null,
      phone: phone?.trim() || null,
      latitude: latitude ?? null,
      longitude: longitude ?? null,
      services: Array.isArray(services) ? services : [],
      specialties: Array.isArray(specialties) ? specialties : [],
      opening_time: opening_time || '08:00:00',
      closing_time: closing_time || '18:00:00',
      is_open: is_open !== false,
      owner_user_id: req.user.id
    });

    try {
      const { getIO } = require('../socket');
      const io = getIO();
      io.emit('service-center:updated', {
        service_center_id: center.id,
        center,
        updated_at: new Date().toISOString()
      });
    } catch {}

    res.status(201).json({ center });
  } catch (err) { next(err); }
}

async function updateMine(req, res, next) {
  try {
    let existing = await sc.findByOwner(req.user.id);
    const { pool } = require('../config/db');

    if (!existing) {
      if (req.user?.email) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers WHERE lower(email) = lower($1) LIMIT 1",
          [req.user.email]
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          existing = rows[0];
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
        }
      }
      if (!existing) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers WHERE owner_user_id IS NULL ORDER BY created_at ASC LIMIT 1"
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          existing = rows[0];
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
        }
      }
      if (!existing && (req.user?.role === 'service_center' || req.user?.role === 'admin')) {
        const { rows } = await pool.query(
          "SELECT * FROM service_centers ORDER BY created_at ASC LIMIT 1"
        ).catch(() => ({ rows: [] }));
        if (rows[0]) {
          existing = rows[0];
          await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, rows[0].id]).catch(() => null);
        }
      }
    }

    if (!existing) {
      if (req.body.name?.trim()) {
        const created = await sc.createCenter({
          name: req.body.name.trim(),
          city: req.body.city || null,
          address: req.body.address || null,
          phone: req.body.phone || null,
          latitude: req.body.latitude ?? null,
          longitude: req.body.longitude ?? null,
          services: req.body.services || [],
          specialties: req.body.specialties || [],
          opening_time: req.body.opening_time || '08:00:00',
          closing_time: req.body.closing_time || '18:00:00',
          is_open: req.body.is_open !== false,
          owner_user_id: req.user.id
        });
        return res.json({ center: created });
      }
      return res.status(404).json({ message: 'No service center found for this account' });
    }

    if (existing && !existing.owner_user_id) {
      await pool.query("UPDATE service_centers SET owner_user_id = $1 WHERE id = $2", [req.user.id, existing.id]).catch(() => null);
    }

    const allowed = [
      'name', 'status', 'trust_level', 'city', 'address', 'phone',
      'latitude', 'longitude', 'services', 'services_menu', 'specialties',
      'opening_time', 'closing_time', 'is_open',
      'emergency_dispatch_enabled', 'emergency_services'
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const center = await sc.updateCenter(existing.id, updates);
    
    try {
      const { getIO } = require('../socket');
      const io = getIO();

      io.emit('service-center:menu-updated', {
        service_center_id: center.id,
        branch_id: center.branch_id || center.id,
        name: center.name,
        city: center.city,
        address: center.address,
        services: center.services,
        services_menu: center.services_menu,
        emergency_services: center.emergency_services,
        emergency_dispatch_enabled: center.emergency_dispatch_enabled,
        minPrice: center.minPrice,
        maxPrice: center.maxPrice,
        updated_at: new Date().toISOString()
      });

      io.emit('service-center:updated', {
        service_center_id: center.id,
        center,
        updated_at: new Date().toISOString()
      });

      if ((req.body.latitude !== undefined || req.body.longitude !== undefined) && center) {
        io.emit('service-center:location-updated', {
          service_center_id: center.id,
          branch_id: center.branch_id,
          latitude: center.latitude,
          longitude: center.longitude,
          name: center.name,
          city: center.city,
          address: center.address,
          updated_at: new Date().toISOString()
        });
      }
    } catch (err) {
      console.error('Failed to emit socket updates:', err);
    }
    
    res.json({ center });
  } catch (err) { next(err); }
}

module.exports = { nearby, byCity, cities, list, getOne, calculateCharges, review, getMine, createMine, updateMine };
