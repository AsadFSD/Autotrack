const sc = require('../models/serviceCenter.model');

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
    const results = await sc.findNearby({ lat, lng, km: radius, serviceType, specialty });
    res.json({ centers: results, count: results.length, lat, lng, radius, service_type: serviceType, specialty });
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
    res.json({ center });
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
    const center = await sc.findByOwner(req.user.id);
    if (!center) return res.status(404).json({ message: 'No service center found for this account' });
    res.json({ center });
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
    res.status(201).json({ center });
  } catch (err) { next(err); }
}

async function updateMine(req, res, next) {
  try {
    const existing = await sc.findByOwner(req.user.id);
    if (!existing) return res.status(404).json({ message: 'No service center found for this account' });
    const allowed = ['name', 'status', 'trust_level', 'city', 'address', 'phone', 'latitude', 'longitude', 'services', 'specialties', 'opening_time', 'closing_time', 'is_open'];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    }
    const center = await sc.updateCenter(existing.id, updates);
    
    // Emit location update event if latitude/longitude changed
    if ((req.body.latitude !== undefined || req.body.longitude !== undefined) && center) {
      try {
        const { getIO } = require('../socket');
        const io = getIO();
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
      } catch (err) {
        console.error('Failed to emit location update:', err);
      }
    }
    
    res.json({ center });
  } catch (err) { next(err); }
}

module.exports = { nearby, byCity, cities, list, getOne, review, getMine, createMine, updateMine };
