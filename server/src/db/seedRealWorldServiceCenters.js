require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { normalizeSpecialties } = require('../utils/reviewUtils');

async function hasTable(table) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = $1
    ) AS ok`,
    [table]
  );
  return !!rows[0]?.ok;
}

async function hasColumn(table, column) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = $1 AND column_name = $2
    ) AS ok`,
    [table, column]
  );
  return !!rows[0]?.ok;
}

async function ensureReviewsAndSpecialtyColumns() {
  if (!(await hasTable('reviews'))) {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS reviews (
        id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
        service_center_id UUID NOT NULL REFERENCES service_centers(id) ON DELETE CASCADE,
        owner_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        service_record_id UUID REFERENCES service_records(id) ON DELETE SET NULL,
        rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
        comment TEXT,
        created_at TIMESTAMP WITH TIME ZONE DEFAULT now()
      )
    `);
  }

  if (!(await hasColumn('service_centers', 'specialties'))) {
    await pool.query(`ALTER TABLE service_centers ADD COLUMN IF NOT EXISTS specialties TEXT[] DEFAULT '{}'::text[]`);
  }
  if (!(await hasColumn('service_center_branches', 'specialties'))) {
    await pool.query(`ALTER TABLE service_center_branches ADD COLUMN IF NOT EXISTS specialties TEXT[] DEFAULT '{}'::text[]`);
  }
}

async function upsertServiceCenterUser({ email, password, name, first_name, last_name }) {
  const existing = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
  if (existing.rows[0]) return existing.rows[0].id;

  const hash = await bcrypt.hash(password, 10);
  const first = first_name || (name ? name.split(' ')[0] : 'Service');
  const last = last_name || (name ? name.split(' ').slice(1).join(' ') : 'Center');

  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1, $2, $3, $4, 'service_center', true)
     RETURNING id`,
    [email, hash, first, last]
  );

  return rows[0].id;
}

async function insertCenter(center) {
  const hasCity = await hasColumn('service_centers', 'city');
  const hasAddress = await hasColumn('service_centers', 'address');
  const hasLatitude = await hasColumn('service_centers', 'latitude');
  const hasLongitude = await hasColumn('service_centers', 'longitude');
  const hasPhone = await hasColumn('service_centers', 'phone');
  const hasEmail = await hasColumn('service_centers', 'email');
  const hasServices = await hasColumn('service_centers', 'services');
  const hasSpecialties = await hasColumn('service_centers', 'specialties');
  const hasStatus = await hasColumn('service_centers', 'status');
  const hasOwnerUserId = await hasColumn('service_centers', 'owner_user_id');
  const hasRating = await hasColumn('service_centers', 'rating');
  const hasTotalReviews = await hasColumn('service_centers', 'total_reviews');
  const hasOpeningTime = await hasColumn('service_centers', 'opening_time');
  const hasClosingTime = await hasColumn('service_centers', 'closing_time');
  const hasIsOpen = await hasColumn('service_centers', 'is_open');
  const hasAvailability = await hasColumn('service_centers', 'availability_status');
  const hasTrustLevel = await hasColumn('service_centers', 'trust_level');

  const existing = await pool.query('SELECT id FROM service_centers WHERE name = $1 LIMIT 1', [center.name]);
  const values = [center.name];
  const columns = ['name'];
  const updateSet = [];
  const updateValues = [];

  if (hasCity) { columns.push('city'); values.push(center.city); updateSet.push('city = $' + (updateValues.length + 2)); updateValues.push(center.city); }
  if (hasAddress) { columns.push('address'); values.push(center.address); updateSet.push('address = $' + (updateValues.length + 2)); updateValues.push(center.address); }
  if (hasLatitude) { columns.push('latitude'); values.push(center.latitude); updateSet.push('latitude = $' + (updateValues.length + 2)); updateValues.push(center.latitude); }
  if (hasLongitude) { columns.push('longitude'); values.push(center.longitude); updateSet.push('longitude = $' + (updateValues.length + 2)); updateValues.push(center.longitude); }
  if (hasPhone) { columns.push('phone'); values.push(center.phone); updateSet.push('phone = $' + (updateValues.length + 2)); updateValues.push(center.phone); }
  if (hasEmail) { columns.push('email'); values.push(center.email); updateSet.push('email = $' + (updateValues.length + 2)); updateValues.push(center.email); }
  if (hasServices) { columns.push('services'); values.push(center.services); updateSet.push('services = $' + (updateValues.length + 2)); updateValues.push(center.services); }
  if (hasSpecialties) { columns.push('specialties'); values.push(normalizeSpecialties(center.specialties)); updateSet.push('specialties = $' + (updateValues.length + 2)); updateValues.push(normalizeSpecialties(center.specialties)); }
  if (hasStatus) { columns.push('status'); values.push(center.status || 'active'); updateSet.push('status = $' + (updateValues.length + 2)); updateValues.push(center.status || 'active'); }
  if (hasOwnerUserId) { columns.push('owner_user_id'); values.push(center.owner_user_id || null); updateSet.push('owner_user_id = $' + (updateValues.length + 2)); updateValues.push(center.owner_user_id || null); }
  if (hasRating) { columns.push('rating'); values.push(center.rating); updateSet.push('rating = $' + (updateValues.length + 2)); updateValues.push(center.rating); }
  if (hasTotalReviews) { columns.push('total_reviews'); values.push(center.total_reviews); updateSet.push('total_reviews = $' + (updateValues.length + 2)); updateValues.push(center.total_reviews); }
  if (hasOpeningTime) { columns.push('opening_time'); values.push(center.opening_time || '08:00:00'); updateSet.push('opening_time = $' + (updateValues.length + 2)); updateValues.push(center.opening_time || '08:00:00'); }
  if (hasClosingTime) { columns.push('closing_time'); values.push(center.closing_time || '18:00:00'); updateSet.push('closing_time = $' + (updateValues.length + 2)); updateValues.push(center.closing_time || '18:00:00'); }
  if (hasIsOpen) { columns.push('is_open'); values.push(center.is_open !== false); updateSet.push('is_open = $' + (updateValues.length + 2)); updateValues.push(center.is_open !== false); }
  if (hasAvailability) { columns.push('availability_status'); values.push(center.availability_status || 'available'); updateSet.push('availability_status = $' + (updateValues.length + 2)); updateValues.push(center.availability_status || 'available'); }
  if (hasTrustLevel) { columns.push('trust_level'); values.push(center.trust_level || 'high'); updateSet.push('trust_level = $' + (updateValues.length + 2)); updateValues.push(center.trust_level || 'high'); }

  const hasMenu = await hasColumn('service_centers', 'services_menu');
  const hasEmerg = await hasColumn('service_centers', 'emergency_services');
  const dummyMenu = center.services_menu || [
    { id: 'srv-1', name: `${center.name} Periodic Care`, price: 3500, duration: '45 mins', description: 'Comprehensive engine and safety inspection.' },
    { id: 'srv-2', name: 'Diagnostics & Scan', price: 1500, duration: '30 mins', description: 'OBD-II telemetry scan and fault clearing.' },
    { id: 'srv-3', name: 'Brake Service', price: 3800, duration: '1 hour', description: 'Pads inspection and hydraulic line service.' }
  ];
  const dummyEmerg = center.emergency_services || [
    { key: 'flat_tire', type: 'flat_tire', title: 'Flat Tire Puncture & Spare', base_fee: 600, emergency_surcharge: 300, enabled: true },
    { key: 'dead_battery', type: 'dead_battery', title: 'Battery Jumpstart', base_fee: 700, emergency_surcharge: 350, enabled: true },
    { key: 'towing_breakdown', type: 'towing_breakdown', title: 'Flatbed Towing Recovery', base_fee: 1800, emergency_surcharge: 700, enabled: true }
  ];
  if (hasMenu) { columns.push('services_menu'); values.push(JSON.stringify(dummyMenu)); updateSet.push('services_menu = $' + (updateValues.length + 2)); updateValues.push(JSON.stringify(dummyMenu)); }
  if (hasEmerg) { columns.push('emergency_services'); values.push(JSON.stringify(dummyEmerg)); updateSet.push('emergency_services = $' + (updateValues.length + 2)); updateValues.push(JSON.stringify(dummyEmerg)); }

  if (existing.rows[0]) {
    const params = [existing.rows[0].id, ...updateValues];
    await pool.query(`UPDATE service_centers SET ${updateSet.join(', ')} WHERE id = $1`, params);
    return existing.rows[0].id;
  }

  const placeholders = columns.map((_, i) => `$${i + 1}`).join(',');
  const { rows } = await pool.query(`INSERT INTO service_centers (${columns.join(', ')}) VALUES (${placeholders}) RETURNING id`, values);
  return rows[0].id;
}

async function insertBranch(centerId, center) {
  if (!(await hasTable('service_center_branches'))) return;
  const hasCity = await hasColumn('service_center_branches', 'city');
  const hasAddress = await hasColumn('service_center_branches', 'address');
  const hasLatitude = await hasColumn('service_center_branches', 'latitude');
  const hasLongitude = await hasColumn('service_center_branches', 'longitude');
  const hasStatus = await hasColumn('service_center_branches', 'status');
  const hasServices = await hasColumn('service_center_branches', 'services_supported');
  const hasSpecialties = await hasColumn('service_center_branches', 'specialties');
  const hasRating = await hasColumn('service_center_branches', 'rating');

  const existingBranch = await pool.query(
    'SELECT id FROM service_center_branches WHERE service_center_id = $1 LIMIT 1',
    [centerId]
  );

  if (existingBranch.rows.length > 0) {
    const updateSets = [];
    const updateVals = [existingBranch.rows[0].id];
    let idx = 2;
    if (hasCity) { updateSets.push(`city = $${idx++}`); updateVals.push(center.city); }
    if (hasAddress) { updateSets.push(`address = $${idx++}`); updateVals.push(center.address); }
    if (hasLatitude) { updateSets.push(`latitude = $${idx++}`); updateVals.push(center.latitude); }
    if (hasLongitude) { updateSets.push(`longitude = $${idx++}`); updateVals.push(center.longitude); }
    if (hasStatus) { updateSets.push(`status = $${idx++}`); updateVals.push('active'); }
    if (hasServices) { updateSets.push(`services_supported = $${idx++}`); updateVals.push(center.services); }
    if (hasSpecialties) { updateSets.push(`specialties = $${idx++}`); updateVals.push(normalizeSpecialties(center.specialties)); }
    if (hasRating) { updateSets.push(`rating = $${idx++}`); updateVals.push(center.rating); }

    if (updateSets.length > 0) {
      await pool.query(`UPDATE service_center_branches SET ${updateSets.join(', ')} WHERE id = $1`, updateVals);
    }
    return;
  }

  const values = [centerId];
  const columns = ['service_center_id'];
  if (hasCity) { columns.push('city'); values.push(center.city); }
  if (hasAddress) { columns.push('address'); values.push(center.address); }
  if (hasLatitude) { columns.push('latitude'); values.push(center.latitude); }
  if (hasLongitude) { columns.push('longitude'); values.push(center.longitude); }
  if (hasStatus) { columns.push('status'); values.push('active'); }
  if (hasServices) { columns.push('services_supported'); values.push(center.services); }
  if (hasSpecialties) { columns.push('specialties'); values.push(normalizeSpecialties(center.specialties)); }
  if (hasRating) { columns.push('rating'); values.push(center.rating); }

  const placeholders = columns.map((_, i) => `$${i + 1}`).join(',');
  await pool.query(`INSERT INTO service_center_branches (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`, values);
}

async function seedReviews(serviceCenterId, ownerIds) {
  if (!(await hasTable('reviews')) || !ownerIds.length) return;
  const comments = [
    'Fast, honest, and very professional.',
    'Great workmanship and clear communication.',
    'Reliable service with fair pricing.',
    'The team handled my issue quickly and professionally.'
  ];

  for (let i = 0; i < 3; i += 1) {
    const ownerId = ownerIds[i % ownerIds.length];
    const rating = 4 + (i % 2);
    const comment = comments[i] || comments[0];
    await pool.query(
      `INSERT INTO reviews (service_center_id, owner_id, rating, comment)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT DO NOTHING`,
      [serviceCenterId, ownerId, rating, comment]
    );
  }
}

async function seedRealWorldServiceCenters() {
  try {
    await ensureReviewsAndSpecialtyColumns();

    const ownerIds = (await pool.query(`SELECT id FROM users WHERE role IN ('owner','customer') ORDER BY created_at ASC LIMIT 8`)).rows.map(r => r.id);
    const centers = [
      {
        name: 'Prime Auto Care Multan',
        city: 'Multan',
        address: 'MDA Colony, Multan',
        phone: '+92-61-4589001',
        email: 'multan@primeautocare.pk',
        latitude: 30.1990,
        longitude: 71.4680,
        services: ['Engine', 'Brakes', 'Electrical', 'General Maintenance'],
        specialties: ['Engine', 'Brakes', 'Electrical', 'General Maintenance'],
        rating: 4.8,
        total_reviews: 142,
        opening_time: '08:00:00',
        closing_time: '20:00:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'prime-multan@autotrack.local',
        login_password: 'PrimeMtn@123',
        account_name: 'Prime Auto Care Multan',
      },
      {
        name: 'Shahbaz Motors Multan',
        city: 'Multan',
        address: 'Khanewal Road, Multan',
        phone: '+92-61-4589002',
        email: 'multan@shahbazmotors.pk',
        latitude: 30.1928,
        longitude: 71.4506,
        services: ['AC/Heating', 'Tires', 'Bodywork', 'General Maintenance'],
        specialties: ['AC/Heating', 'Tires', 'Bodywork', 'General Maintenance'],
        rating: 4.6,
        total_reviews: 118,
        opening_time: '09:00:00',
        closing_time: '19:00:00',
        is_open: true,
        availability_status: 'busy',
        trust_level: 'high',
        login_email: 'shahbaz-multan@autotrack.local',
        login_password: 'ShahbazMtn@123',
        account_name: 'Shahbaz Motors Multan',
      },
      {
        name: 'Metro Wheel & Brake Center Multan',
        city: 'Multan',
        address: 'Bosan Road, Multan',
        phone: '+92-61-4589003',
        email: 'multan@metrowheel.pk',
        latitude: 30.2112,
        longitude: 71.4878,
        services: ['Brakes', 'Tires', 'Suspension', 'Electrical'],
        specialties: ['Brakes', 'Tires', 'Electrical'],
        rating: 4.7,
        total_reviews: 198,
        opening_time: '08:30:00',
        closing_time: '20:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'metro-multan@autotrack.local',
        login_password: 'MetroMtn@123',
        account_name: 'Metro Wheel & Brake Center Multan',
      },
      {
        name: 'Blue Line Garage Multan',
        city: 'Multan',
        address: 'Nawan Shehr, Multan',
        phone: '+92-61-4589004',
        email: 'multan@bluelinegarage.pk',
        latitude: 30.1694,
        longitude: 71.5206,
        services: ['Engine', 'Electrical', 'Brakes', 'Tires'],
        specialties: ['Engine', 'Electrical', 'Brakes', 'Tires'],
        rating: 4.5,
        total_reviews: 84,
        opening_time: '08:00:00',
        closing_time: '19:00:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'blueline-multan@autotrack.local',
        login_password: 'BlueMtn@123',
        account_name: 'Blue Line Garage Multan',
      },
      {
        name: 'Al-Madina Auto Service Multan',
        city: 'Multan',
        address: 'Vehari Road, Multan',
        phone: '+92-61-4589005',
        email: 'multan@almadinaauto.pk',
        latitude: 30.1834,
        longitude: 71.4367,
        services: ['Engine', 'Diagnostics', 'General Maintenance', 'AC/Heating'],
        specialties: ['Engine', 'General Maintenance', 'AC/Heating'],
        rating: 4.4,
        total_reviews: 76,
        opening_time: '09:00:00',
        closing_time: '20:00:00',
        is_open: true,
        availability_status: 'open',
        trust_level: 'high',
        login_email: 'almadina-multan@autotrack.local',
        login_password: 'AlmadinaMtn@123',
        account_name: 'Al-Madina Auto Service Multan',
      },
      {
        name: 'King Motors Multan',
        city: 'Multan',
        address: 'Multan Cantt, Multan',
        phone: '+92-61-4589006',
        email: 'multan@kingmotors.pk',
        latitude: 30.2145,
        longitude: 71.4972,
        services: ['Transmission', 'Suspension', 'Electrical', 'Bodywork'],
        specialties: ['Electrical', 'Bodywork', 'Suspension'],
        rating: 4.7,
        total_reviews: 91,
        opening_time: '08:00:00',
        closing_time: '18:30:00',
        is_open: true,
        availability_status: 'busy',
        trust_level: 'high',
        login_email: 'king-multan@autotrack.local',
        login_password: 'KingMtn@123',
        account_name: 'King Motors Multan',
      },
      {
        name: 'Fast Lane Car Clinic Multan',
        city: 'Multan',
        address: 'Sher Shah Road, Multan',
        phone: '+92-61-4589007',
        email: 'multan@fastlaneclinic.pk',
        latitude: 30.1765,
        longitude: 71.5031,
        services: ['Bodywork', 'Paint', 'Tires', 'General Maintenance'],
        specialties: ['Bodywork', 'Tires', 'General Maintenance'],
        rating: 4.5,
        total_reviews: 69,
        opening_time: '09:30:00',
        closing_time: '19:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'fastlane-multan@autotrack.local',
        login_password: 'FastlaneMtn@123',
        account_name: 'Fast Lane Car Clinic Multan',
      },
      {
        name: 'Grand Auto Care Multan',
        city: 'Multan',
        address: 'Abdali Road, Multan',
        phone: '+92-61-4589008',
        email: 'multan@grandautocare.pk',
        latitude: 30.2056,
        longitude: 71.4301,
        services: ['AC/Heating', 'Diagnostics', 'Brakes', 'Engine'],
        specialties: ['AC/Heating', 'Brakes', 'Engine'],
        rating: 4.6,
        total_reviews: 103,
        opening_time: '08:30:00',
        closing_time: '20:00:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'grandcare-multan@autotrack.local',
        login_password: 'GrandMtn@123',
        account_name: 'Grand Auto Care Multan',
      },
      {
        name: 'Starline Garage Multan',
        city: 'Multan',
        address: 'Shah Rukn-e-Alam Road, Multan',
        phone: '+92-61-4589009',
        email: 'multan@starlinegarage.pk',
        latitude: 30.2211,
        longitude: 71.4620,
        services: ['Electrical', 'AC/Heating', 'Tires', 'Maintenance'],
        specialties: ['Electrical', 'AC/Heating', 'Tires'],
        rating: 4.4,
        total_reviews: 58,
        opening_time: '08:00:00',
        closing_time: '19:00:00',
        is_open: true,
        availability_status: 'open',
        trust_level: 'high',
        login_email: 'starline-multan@autotrack.local',
        login_password: 'StarlineMtn@123',
        account_name: 'Starline Garage Multan',
      },
      {
        name: 'Apex Auto Works Multan',
        city: 'Multan',
        address: 'Old Bahawalpur Road, Multan',
        phone: '+92-61-4589010',
        email: 'multan@apexautoworks.pk',
        latitude: 30.1708,
        longitude: 71.4824,
        services: ['Engine', 'Bodywork', 'Diagnostics', 'General Maintenance'],
        specialties: ['Engine', 'Bodywork', 'General Maintenance'],
        rating: 4.8,
        total_reviews: 112,
        opening_time: '08:00:00',
        closing_time: '21:00:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'apex-multan@autotrack.local',
        login_password: 'ApexMtn@123',
        account_name: 'Apex Auto Works Multan',
      },
      {
        name: 'AutoTrack Premier Care Hub',
        city: 'Islamabad',
        address: 'Plot 42, Industrial Area, Sector I-9/3, Islamabad',
        phone: '+92-51-4448921',
        email: 'islamabad@autotrack.pk',
        latitude: 33.6685,
        longitude: 73.0569,
        services: ['Computer Diagnostics', 'Engine Overhaul', 'Hybrid Care', 'Brake Systems'],
        specialties: ['Computer Diagnostics', 'Engine Overhaul', 'Hybrid Care', 'Brake Systems'],
        rating: 4.9,
        total_reviews: 142,
        opening_time: '08:30:00',
        closing_time: '19:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'care-islamabad@autotrack.local',
        login_password: 'CareIsl@123',
        account_name: 'AutoTrack Premier Care Hub',
      },
      {
        name: 'Rawal Auto Express & Diagnostics',
        city: 'Rawalpindi',
        address: 'Main Peshawar Road, Saddar, Rawalpindi',
        phone: '+92-51-5567812',
        email: 'rawalpindi@autotrack.pk',
        latitude: 33.5973,
        longitude: 73.0479,
        services: ['Brake Systems', 'Engine Tune-Up', 'Periodic Care', 'Wheel Alignment'],
        specialties: ['Brake Systems', 'Engine Tune-Up', 'Periodic Care', 'Wheel Alignment'],
        rating: 4.7,
        total_reviews: 98,
        opening_time: '08:00:00',
        closing_time: '20:00:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'rawal-pindi@autotrack.local',
        login_password: 'RawalPindi@123',
        account_name: 'Rawal Auto Express & Diagnostics',
      },
      {
        name: 'Lahore Precision Fleet & Auto Care',
        city: 'Lahore',
        address: '88-A, Gurumangat Road, Gulberg III, Lahore',
        phone: '+92-42-35789901',
        email: 'lahore@autotrack.pk',
        latitude: 31.5126,
        longitude: 74.3482,
        services: ['Hybrid Care', 'Transmission Flush', 'Diagnostics', 'Brakes'],
        specialties: ['Hybrid Care', 'Transmission Flush', 'Diagnostics', 'Brakes'],
        rating: 4.9,
        total_reviews: 210,
        opening_time: '08:30:00',
        closing_time: '20:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'precision-lahore@autotrack.local',
        login_password: 'PrecisionLhr@123',
        account_name: 'Lahore Precision Fleet & Auto Care',
      },
      {
        name: 'Karachi Auto Care Plus',
        city: 'Karachi',
        address: 'Shop 14, Block 6, PECHS, Main Shahrah-e-Faisal, Karachi',
        phone: '+92-21-34560001',
        email: 'karachi@autotrack.pk',
        latitude: 24.8607,
        longitude: 67.0650,
        services: ['Synthetic Oil', 'Tyre Service', 'AC Repair', 'Engine Overhaul'],
        specialties: ['Synthetic Oil', 'Tyre Service', 'AC Repair', 'Engine Overhaul'],
        rating: 4.8,
        total_reviews: 146,
        opening_time: '08:30:00',
        closing_time: '20:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'autocare-karachi@autotrack.local',
        login_password: 'AutoCareKhi@123',
        account_name: 'Karachi Auto Care Plus',
      },
      {
        name: 'Faisalabad Motor Works & Care',
        city: 'Faisalabad',
        address: 'Kotwali Road, Clock Tower City, Faisalabad',
        phone: '+92-41-2601144',
        email: 'faisalabad@autotrack.pk',
        latitude: 31.4285,
        longitude: 73.1165,
        services: ['Engine Care', 'Brake Systems', 'Suspension Overhaul', 'Battery Service'],
        specialties: ['Engine Care', 'Brake Systems', 'Suspension Overhaul', 'Battery Service'],
        rating: 4.7,
        total_reviews: 88,
        opening_time: '08:00:00',
        closing_time: '19:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'motorworks-fsd@autotrack.local',
        login_password: 'MotorWorksFsd@123',
        account_name: 'Faisalabad Motor Works & Care',
      },
      {
        name: 'Khyber Auto Clinic & Diagnostics',
        city: 'Peshawar',
        address: 'University Road, near Board Bazar, Peshawar',
        phone: '+92-91-5842233',
        email: 'peshawar@autotrack.pk',
        latitude: 34.0084,
        longitude: 71.5342,
        services: ['Diagnostics', 'AC Service', 'Engine Overhaul', 'Brake Systems'],
        specialties: ['Diagnostics', 'AC Service', 'Engine Overhaul', 'Brake Systems'],
        rating: 4.8,
        total_reviews: 76,
        opening_time: '08:30:00',
        closing_time: '19:30:00',
        is_open: true,
        availability_status: 'available',
        trust_level: 'high',
        login_email: 'khyber-peshawar@autotrack.local',
        login_password: 'KhyberPwr@123',
        account_name: 'Khyber Auto Clinic & Diagnostics',
      }
    ];

    const seededLogins = [];
    for (const center of centers) {
      const ownerUserId = await upsertServiceCenterUser({
        email: center.login_email,
        password: center.login_password,
        name: center.account_name,
        first_name: center.account_name.split(' ')[0],
        last_name: center.account_name.split(' ').slice(1).join(' '),
      });
      const centerId = await insertCenter({ ...center, owner_user_id: ownerUserId });
      await insertBranch(centerId, center);
      if (ownerIds.length) {
        await seedReviews(centerId, ownerIds);
      }
      seededLogins.push({ name: center.name, email: center.login_email, password: center.login_password });
    }

    console.log('Real-world service centers, logins, ratings, and offerings seeded');
    return seededLogins;
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exitCode = 1;
    return [];
  }
}

async function run() {
  const seededLogins = await seedRealWorldServiceCenters();
  if (seededLogins.length) {
    console.log('\nService-center login accounts:');
    for (const login of seededLogins) {
      console.log(`  - ${login.email} / ${login.password}`);
    }
  }
}

if (require.main === module) {
  run().finally(() => pool.end());
}

module.exports = { run: seedRealWorldServiceCenters };
