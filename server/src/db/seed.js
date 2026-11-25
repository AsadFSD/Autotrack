require('dotenv').config();
const bcrypt = require('bcrypt');
const { pool } = require('../config/db');
const { run: seedRealWorldServiceCenters } = require('./seedRealWorldServiceCenters');

async function hasColumn(table, col) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema='public' AND table_name=$1 AND column_name=$2
    ) AS ok`,
    [table, col]
  );
  return !!rows[0]?.ok;
}

async function hasTable(table) {
  const { rows } = await pool.query(
    `SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema='public' AND table_name=$1
    ) AS ok`,
    [table]
  );
  return !!rows[0]?.ok;
}

async function upsertUser({ email, password, role, name, first_name, last_name, username }) {
  const exists = await pool.query('SELECT id, username FROM users WHERE email = $1 LIMIT 1', [email]);
  const hasUsernameCol = await hasColumn('users', 'username');

  if (exists.rows.length) {
    if (hasUsernameCol && username && !exists.rows[0].username) {
      await pool.query('UPDATE users SET username = $1 WHERE id = $2', [username, exists.rows[0].id]);
    }
    return exists.rows[0].id;
  }
  const hash = await bcrypt.hash(password, 10);
  
  const finalFirstName = first_name || (name ? name.split(' ')[0] : 'User');
  const finalLastName = last_name || (name ? name.split(' ').slice(1).join(' ') : 'Account');
  const finalName = name || `${finalFirstName} ${finalLastName}`;
  
  const finalRole = role.toLowerCase();
  
  if (hasUsernameCol && username) {
    const { rows } = await pool.query(
      `INSERT INTO users (email, password_hash, first_name, last_name, name, username, role, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,true) RETURNING id`,
      [email, hash, finalFirstName, finalLastName, finalName, username.toLowerCase(), finalRole]
    );
    return rows[0].id;
  }

  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, name, role, is_active)
     VALUES ($1,$2,$3,$4,$5,$6,true) RETURNING id`,
    [email, hash, finalFirstName, finalLastName, finalName, finalRole]
  );
  return rows[0].id;
}

async function seedDefaultAccounts() {
  console.log('⏳ Seeding default accounts...');
  const accounts = [
    { email: 'admin@autotrack.local', password: 'Admin@12345', role: 'admin', name: 'System Admin', first_name: 'System', last_name: 'Admin', username: 'admin' },
    { email: 'owner1@autotrack.local', password: 'Owner@12345', role: 'owner', name: 'Owner One', first_name: 'Owner', last_name: 'One', username: 'owner1' },
    { email: 'service1@autotrack.local', password: 'Service@12345', role: 'service_center', name: 'Service One', first_name: 'Service', last_name: 'One', username: 'service1' }
  ];

  const ids = {};
  for (const a of accounts) {
    ids[a.email] = await upsertUser(a);
  }
  console.log('Default accounts seeded');
  return { accounts, ids };
}

const DEFAULT_SEED_SERVICES_MENU = [
  { id: 'srv-oil-01', name: 'Synthetic Oil & Filter Service', price: 3800, duration: '40 mins', description: '5W-30 synthetic engine oil with OEM filter replacement.' },
  { id: 'srv-diag-02', name: 'Computerized Engine Diagnostics', price: 1500, duration: '30 mins', description: 'OBD-II telemetry scan, sensor calibration, fault clearing.' },
  { id: 'srv-brk-03', name: 'Brake Rotor & Pad Overhaul', price: 4200, duration: '1 hour', description: 'Front & rear pad replacement, rotor skimming, line bleeding.' },
  { id: 'srv-ac-04', name: 'AC Refrigerant Refill & Service', price: 3200, duration: '45 mins', description: 'Vacuum leak check, R134a gas recharge, cabin filter wash.' },
  { id: 'srv-align-05', name: '3D Wheel Alignment & Balancing', price: 2000, duration: '35 mins', description: 'Laser 4-wheel alignment and digital weight balancing.' }
];

const DEFAULT_SEED_EMERGENCY_SERVICES = [
  { key: 'flat_tire', type: 'flat_tire', title: 'Flat Tire Puncture & Spare Installation', base_fee: 600, emergency_surcharge: 300, enabled: true, description: 'Roadside puncture repair or spare installation.' },
  { key: 'dead_battery', type: 'dead_battery', title: 'Battery Jumpstart & Alternator Test', base_fee: 700, emergency_surcharge: 350, enabled: true, description: 'Fast mobile jumpstart and terminal diagnostic.' },
  { key: 'fuel_empty', type: 'fuel_empty', title: 'Emergency Roadside Fuel Delivery', base_fee: 500, emergency_surcharge: 400, enabled: true, description: '5 Liters Petrol or Diesel delivered to your coordinates.' },
  { key: 'towing_breakdown', type: 'towing_breakdown', title: 'Hydraulic Flatbed Towing Recovery', base_fee: 1800, emergency_surcharge: 700, enabled: true, description: 'Flatbed recovery to workshop or specified location.' }
];

async function seedDefaultServiceCenters(ownerUserId) {
  console.log('⏳ Seeding default service centers...');
  const centers = [
    { name: 'Capital EV & Care', city: 'Islamabad', address: 'Plot 15, Sector F-8 Markaz, Islamabad', phone: '+92-51-2856100', email: 'service1@autotrack.local', opening_time: '08:00:00', closing_time: '18:30:00', latitude: 33.6844, longitude: 73.0479, services: ['ev', 'diagnostics', 'paint', 'oil_change', 'brake_check', 'maintenance'] },
    { name: 'Rawal Auto Express', city: 'Rawalpindi', address: 'Main Peshawar Road, Saddar, Rawalpindi', phone: '+92-51-5567812', email: 'rawalpindi@autotrack.pk', opening_time: '08:00:00', closing_time: '19:00:00', latitude: 33.5973, longitude: 73.0479, services: ['repair', 'maintenance', 'brakes'] },
    { name: 'Prime Auto Lahore', city: 'Lahore', address: 'Gulberg Main Blvd, Lahore', phone: '+92-42-35870011', email: 'lahore@autotrack.pk', opening_time: '08:30:00', closing_time: '20:00:00', latitude: 31.5204, longitude: 74.3587, services: ['petrol', 'ev', 'paint'] },
    { name: 'Metro Service Karachi', city: 'Karachi', address: 'Shahrah-e-Faisal, Karachi', phone: '+92-21-34560001', email: 'karachi@autotrack.pk', opening_time: '08:30:00', closing_time: '20:30:00', latitude: 24.8607, longitude: 67.0011, services: ['petrol', 'diesel', 'ac_repair'] },
    { name: 'Faisalabad Motor Works', city: 'Faisalabad', address: 'Kotwali Road, Faisalabad', phone: '+92-41-2601144', email: 'faisalabad@autotrack.pk', opening_time: '08:00:00', closing_time: '19:30:00', latitude: 31.4285, longitude: 73.1165, services: ['repair', 'maintenance', 'inspection'] },
    { name: 'Khyber Auto Clinic', city: 'Peshawar', address: 'University Road, Peshawar', phone: '+92-91-5842233', email: 'peshawar@autotrack.pk', opening_time: '08:30:00', closing_time: '19:30:00', latitude: 34.0084, longitude: 71.5342, services: ['diagnostics', 'ac_repair', 'repair'] },
    { name: 'City Auto Care Multan', city: 'Multan', address: 'MDA Colony, Multan', phone: '+92-61-4512390', email: 'multan@autotrack.pk', opening_time: '08:00:00', closing_time: '19:00:00', latitude: 30.1990, longitude: 71.4680, services: ['repair','maintenance','inspection'] },
    { name: 'Shahbaz Motors Multan', city: 'Multan', address: 'Khanewal Road, Multan', phone: '+92-61-6523910', email: 'shahbaz@autotrack.pk', opening_time: '08:30:00', closing_time: '19:00:00', latitude: 30.1928, longitude: 71.4506, services: ['repair','maintenance'] },
    { name: 'Prime Garage Multan', city: 'Multan', address: 'Bosan Road, Multan', phone: '+92-61-7548211', email: 'primegarage@autotrack.pk', opening_time: '08:00:00', closing_time: '18:30:00', latitude: 30.2112, longitude: 71.4878, services: ['inspection','repair'] }
  ];

  const hasBranches = await hasTable('service_center_branches');
  const hasMenuCol = await hasColumn('service_centers', 'services_menu');
  const hasEmergCol = await hasColumn('service_centers', 'emergency_services');
  const hasPhoneCol = await hasColumn('service_centers', 'phone');
  const hasOpenCol = await hasColumn('service_centers', 'opening_time');
  const created = [];
  for (const c of centers) {
    const existing = await pool.query('SELECT id FROM service_centers WHERE name = $1 LIMIT 1', [c.name]);
    let centerId;
    const centerOwner = c.name === 'Capital EV & Care' ? ownerUserId : null;
    if (existing.rows.length) {
      centerId = existing.rows[0].id;
      if (hasMenuCol) {
        await pool.query('UPDATE service_centers SET services_menu = $1 WHERE id = $2 AND (services_menu IS NULL OR services_menu = \'[]\'::jsonb)', [JSON.stringify(DEFAULT_SEED_SERVICES_MENU), centerId]);
      }
      if (hasEmergCol) {
        await pool.query('UPDATE service_centers SET emergency_services = $1 WHERE id = $2 AND (emergency_services IS NULL OR emergency_services = \'[]\'::jsonb)', [JSON.stringify(DEFAULT_SEED_EMERGENCY_SERVICES), centerId]);
      }
      if (hasPhoneCol && c.phone) {
        await pool.query('UPDATE service_centers SET phone = COALESCE(phone, $1), address = COALESCE(address, $2) WHERE id = $3', [c.phone, c.address, centerId]);
      }
      if (hasOpenCol && c.opening_time) {
        await pool.query('UPDATE service_centers SET opening_time = COALESCE(opening_time, $1), closing_time = COALESCE(closing_time, $2) WHERE id = $3', [c.opening_time, c.closing_time, centerId]);
      }
    } else {
      if (await hasColumn('service_centers', 'city')) {
        const { rows } = await pool.query(
          `INSERT INTO service_centers (name, city, address, phone, email, opening_time, closing_time, latitude, longitude, services, status, owner_user_id, services_menu, emergency_services)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'active',$11,$12,$13) RETURNING id`,
          [c.name, c.city, c.address, c.phone || null, c.email || null, c.opening_time || '08:00:00', c.closing_time || '18:30:00', c.latitude, c.longitude, c.services, centerOwner, JSON.stringify(DEFAULT_SEED_SERVICES_MENU), JSON.stringify(DEFAULT_SEED_EMERGENCY_SERVICES)]
        );
        centerId = rows[0].id;
      } else {
        const { rows } = await pool.query(
          `INSERT INTO service_centers (name, status, trust_level, created_by)
           VALUES ($1,'active','medium',$2) RETURNING id`,
          [c.name, centerOwner]
        );
        centerId = rows[0].id;
      }
    }

    if (hasBranches) {
      await pool.query(
        `INSERT INTO service_center_branches
          (service_center_id, city, address, latitude, longitude, status, services_supported)
         VALUES ($1,$2,$3,$4,$5,'active',$6)
         ON CONFLICT DO NOTHING`,
        [centerId, c.city, c.address, c.latitude, c.longitude, c.services]
      );
    }
    created.push({ ...c, id: centerId });
  }

  if (ownerUserId) {
    await pool.query(
      "UPDATE service_centers SET owner_user_id = NULL WHERE owner_user_id = $1 AND name != 'Capital EV & Care'",
      [ownerUserId]
    );
    await pool.query(
      "UPDATE service_centers SET owner_user_id = $1 WHERE name = 'Capital EV & Care'",
      [ownerUserId]
    );
  }
  console.log('Default service centers seeded');
  return created;
}

async function seedExtensiveServiceCenters() {
  console.log('⏳ Seeding extensive service center list...');
  
  const hasCity = await hasColumn('service_centers', 'city');
  const hasPhone = await hasColumn('service_centers', 'phone');
  const hasEmail = await hasColumn('service_centers', 'email');
  
  if (!hasCity) {
    console.log('Skipping extensive service centers (schema not compatible)');
    return;
  }

  const SERVICE_CENTERS = [
    { name: 'Karachi Auto Care Plus', city: 'Karachi', address: 'Shop 14, Block 6, PECHS, Karachi', phone: '021-34560001', email: 'care@kacplus.pk', latitude: 24.8800, longitude: 67.0650, services: ['Oil Change','Tyre Service','AC Repair','Engine Tune-up','Battery'], rating: 4.5, total_reviews: 128 },
    { name: 'DHA Motors Workshop', city: 'Karachi', address: 'Phase 5, DHA, Karachi', phone: '021-35220045', email: 'info@dhamotors.pk', latitude: 24.8100, longitude: 67.0680, services: ['Full Service','Body Work','Diagnostics','Transmission'], rating: 4.7, total_reviews: 203 },
    { name: 'Lahore Premium Auto Service', city: 'Lahore', address: 'Main Boulevard, Gulberg III, Lahore', phone: '042-35762001', email: 'service@lpas.pk', latitude: 31.5100, longitude: 74.3350, services: ['Full Service','Diagnostics','Wheel Alignment','Engine Tune-up'], rating: 4.8, total_reviews: 312 },
    { name: 'Defence Auto Workshop', city: 'Lahore', address: 'DHA Phase 6, Lahore', phone: '042-37184520', email: 'daw@defence.pk', latitude: 31.4700, longitude: 74.4100, services: ['Oil Change','AC Repair','Battery','Electrical','Suspension'], rating: 4.6, total_reviews: 178 },
    { name: 'F-7 Premium Car Workshop', city: 'Islamabad', address: 'F-7 Markaz, Islamabad', phone: '051-2650001', email: 'f7workshop@isl.pk', latitude: 33.7215, longitude: 73.0481, services: ['Full Service','Diagnostics','Wheel Alignment','Painting'], rating: 4.7, total_reviews: 221 },
  ];

  let inserted = 0;
  for (const sc of SERVICE_CENTERS) {
    const existing = await pool.query(
      'SELECT id FROM service_centers WHERE name=$1 LIMIT 1',
      [sc.name]
    );
    if (existing.rows.length) continue;

    const columns = ['name', 'city', 'address', 'latitude', 'longitude', 'services', 'status'];
    const values = [sc.name, sc.city, sc.address, sc.latitude, sc.longitude, sc.services, 'active'];
    let paramCount = 7;

    if (hasPhone) {
      columns.push('phone');
      values.push(sc.phone);
      paramCount++;
    }
    if (hasEmail) {
      columns.push('email');
      values.push(sc.email);
      paramCount++;
    }
    if (await hasColumn('service_centers', 'rating')) {
      columns.push('rating');
      values.push(sc.rating);
      paramCount++;
    }
    if (await hasColumn('service_centers', 'total_reviews')) {
      columns.push('total_reviews');
      values.push(sc.total_reviews);
      paramCount++;
    }

    const placeholders = Array.from({length: paramCount}, (_, i) => `$${i+1}`).join(',');
    const query = `INSERT INTO service_centers (${columns.join(',')}) VALUES (${placeholders})`;

    await pool.query(query, values);
    inserted++;
  }
  console.log(`Extensive service centers seeded (${inserted} new)`);
}

async function seedDefaultVehiclesAndMaintenance(ids, defaultCenters) {
  console.log('⏳ Seeding demo vehicles and maintenance schedules...');
  const ownerId = ids['owner1@autotrack.local'];
  const serviceCenter = defaultCenters?.[0];
  if (!ownerId) return;

  const vehicles = [
    { vin: 'PAK-CIVIC-2023-01', make: 'Honda', model: 'Civic RS Turbo', year: 2023, license_plate: 'ICT-LE-490', mileage: 18500 },
    { vin: 'PAK-COROLLA-2022-02', make: 'Toyota', model: 'Corolla Altis Grande', year: 2022, license_plate: 'ISB-GA-712', mileage: 34200 }
  ];

  const vehicleIds = [];
  for (const v of vehicles) {
    const existing = await pool.query('SELECT id FROM vehicles WHERE vin=$1 LIMIT 1', [v.vin]);
    if (existing.rows.length) {
      vehicleIds.push(existing.rows[0].id);
    } else {
      const ins = await pool.query(
        `INSERT INTO vehicles (current_owner_id, owner_id, vin, make, model, year, license_plate, mileage, status, is_active)
         VALUES ($1, $1, $2, $3, $4, $5, $6, $7, 'active', true) RETURNING id`,
        [ownerId, v.vin, v.make, v.model, v.year, v.license_plate, v.mileage]
      );
      vehicleIds.push(ins.rows[0].id);
    }
  }

  const premierHubRes = await pool.query("SELECT id FROM service_centers WHERE name = 'AutoTrack Premier Care Hub' LIMIT 1");
  const premierHubId = premierHubRes.rows[0]?.id;

  if (vehicleIds.length > 0 && (serviceCenter?.id || premierHubId)) {
    const schedules = [
      {
        id: '95714a73-d575-4195-8d34-7bca7e4c4104',
        vehicle_id: vehicleIds[0],
        service_name: 'Periodic Care & Computer Diagnostics',
        service_type: 'oil_change',
        description: 'Comprehensive computerized telemetry scan, OBD-II sensor calibration, and full synthetic periodic service.',
        status: 'pending',
        response_status: 'pending',
        assigned_to: premierHubId || serviceCenter?.id,
        next_service_date: new Date(Date.now() + 8 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        scheduled_time: '10:30',
        next_service_mileage: 20000,
        estimated_cost: 4500,
        service_charge: 0,
        distance_km: 0.0
      },
      {
        vehicle_id: vehicleIds[0],
        service_name: 'Synthetic Oil & Filter Service',
        service_type: 'oil_change',
        description: 'Periodic 20,000 km engine maintenance with full synthetic oil and multi-point check.',
        status: 'pending',
        response_status: 'pending',
        assigned_to: serviceCenter?.id || premierHubId,
        next_service_date: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        scheduled_time: '09:00',
        next_service_mileage: 20000,
        estimated_cost: 4500,
        service_charge: 4500,
        distance_km: 3.5
      },
      {
        vehicle_id: vehicleIds[1],
        service_name: 'Brake Rotor & Pad Overhaul',
        service_type: 'brake_check',
        description: 'Front and rear brake inspection, rotor pad adjustment and brake fluid test.',
        status: 'accepted',
        response_status: 'accepted',
        assigned_to: serviceCenter?.id || premierHubId,
        next_service_date: new Date(Date.now() + 12 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        scheduled_time: '14:00',
        next_service_mileage: 35000,
        estimated_cost: 5200,
        service_charge: 5200,
        distance_km: 4.8
      }
    ];

    const hasScheduledTime = await hasColumn('maintenance_schedules', 'scheduled_time');

    for (const s of schedules) {
      let existing;
      if (s.id) {
        existing = await pool.query('SELECT id FROM maintenance_schedules WHERE id = $1 LIMIT 1', [s.id]);
        if (existing.rows.length) {
          await pool.query(
            `UPDATE maintenance_schedules 
             SET assigned_to = $1, service_name = $2, service_type = $3, status = $4, next_service_date = $5, is_active = true
             WHERE id = $6`,
            [s.assigned_to, s.service_name, s.service_type, s.status, s.next_service_date, s.id]
          );
          continue;
        }
      } else {
        existing = await pool.query(
          'SELECT id FROM maintenance_schedules WHERE vehicle_id = $1 AND service_name = $2 LIMIT 1',
          [s.vehicle_id, s.service_name]
        );
      }

      if (!existing.rows.length) {
        if (s.id) {
          if (hasScheduledTime) {
            await pool.query(
              `INSERT INTO maintenance_schedules 
               (id, user_id, vehicle_id, service_name, service_type, description, status, response_status, assigned_to, next_service_date, scheduled_time, next_service_mileage, estimated_cost, service_charge, distance_km, is_active)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, true)
               ON CONFLICT (id) DO UPDATE SET assigned_to = EXCLUDED.assigned_to, next_service_date = EXCLUDED.next_service_date`,
              [s.id, ownerId, s.vehicle_id, s.service_name, s.service_type, s.description, s.status, s.response_status, s.assigned_to, s.next_service_date, s.scheduled_time, s.next_service_mileage, s.estimated_cost, s.service_charge, s.distance_km]
            );
          } else {
            await pool.query(
              `INSERT INTO maintenance_schedules 
               (id, user_id, vehicle_id, service_name, service_type, description, status, response_status, assigned_to, next_service_date, next_service_mileage, estimated_cost, service_charge, distance_km, is_active)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, true)
               ON CONFLICT (id) DO UPDATE SET assigned_to = EXCLUDED.assigned_to, next_service_date = EXCLUDED.next_service_date`,
              [s.id, ownerId, s.vehicle_id, s.service_name, s.service_type, s.description, s.status, s.response_status, s.assigned_to, s.next_service_date, s.next_service_mileage, s.estimated_cost, s.service_charge, s.distance_km]
            );
          }
        } else {
          await pool.query(
            `INSERT INTO maintenance_schedules 
             (user_id, vehicle_id, service_name, service_type, description, status, response_status, assigned_to, next_service_date, next_service_mileage, estimated_cost, service_charge, is_active)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, true)`,
            [ownerId, s.vehicle_id, s.service_name, s.service_type, s.description, s.status, s.response_status, s.assigned_to, s.next_service_date, s.next_service_mileage, s.estimated_cost, s.service_charge]
          );
        }
      }
    }
  }
  console.log('Demo vehicles and maintenance schedules seeded successfully');
}

async function run() {
  try {
    console.log('\nAutoTrack Database Seeding Started\n');

    const { accounts, ids } = await seedDefaultAccounts();

    const defaultCenters = await seedDefaultServiceCenters(ids['service1@autotrack.local']);

    await seedRealWorldServiceCenters();

    await seedExtensiveServiceCenters();

    await seedDefaultVehiclesAndMaintenance(ids, defaultCenters);

    console.log('\nSeeding Complete!\n');
    console.log('Default Seeded Accounts:');
    for (const a of accounts) {
      console.log(`  - ${a.email} / ${a.password} (${a.role})`);
    }
    console.log('\nService Centers: Seeded verified service center profiles.\n');

    process.exit(0);
  } catch (err) {
    console.error('Seeding failed:', err);
    process.exit(1);
  }
}

run();
