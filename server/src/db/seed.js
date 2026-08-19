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

async function upsertUser({ email, password, role, name, first_name, last_name }) {
  const exists = await pool.query('SELECT id FROM users WHERE email = $1 LIMIT 1', [email]);
  if (exists.rows.length) return exists.rows[0].id;
  const hash = await bcrypt.hash(password, 10);
  
  // Parse name if not provided
  const finalFirstName = first_name || (name ? name.split(' ')[0] : 'User');
  const finalLastName = last_name || (name ? name.split(' ').slice(1).join(' ') : 'Account');
  const finalName = name || `${finalFirstName} ${finalLastName}`;
  
  // Normalize role to lowercase
  const finalRole = role.toLowerCase();
  
  const { rows } = await pool.query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role, is_active)
     VALUES ($1,$2,$3,$4,$5,true) RETURNING id`,
    [email, hash, finalFirstName, finalLastName, finalRole]
  );
  return rows[0].id;
}

async function seedDefaultAccounts() {
  console.log('⏳ Seeding default accounts...');
  const accounts = [
    { email: 'admin@autotrack.local', password: 'Admin@12345', role: 'admin', name: 'System Admin', first_name: 'System', last_name: 'Admin' },
    { email: 'owner1@autotrack.local', password: 'Owner@12345', role: 'owner', name: 'Owner One', first_name: 'Owner', last_name: 'One' },
    { email: 'service1@autotrack.local', password: 'Service@12345', role: 'service_center', name: 'Service One', first_name: 'Service', last_name: 'One' }
  ];

  const ids = {};
  for (const a of accounts) {
    ids[a.email] = await upsertUser(a);
  }
  console.log('✅ Default accounts seeded');
  return { accounts, ids };
}

async function seedDefaultServiceCenters(ownerUserId) {
  console.log('⏳ Seeding default service centers...');
  const centers = [
    { name: 'Prime Auto Lahore', city: 'Lahore', address: 'Gulberg Main Blvd', latitude: 31.5204, longitude: 74.3587, services: ['petrol', 'ev', 'paint'] },
    { name: 'Metro Service Karachi', city: 'Karachi', address: 'Shahrah-e-Faisal', latitude: 24.8607, longitude: 67.0011, services: ['petrol', 'diesel', 'ac_repair'] },
    { name: 'Capital EV & Care', city: 'Islamabad', address: 'F-8 Markaz', latitude: 33.6844, longitude: 73.0479, services: ['ev', 'diagnostics', 'paint'] },
    { name: 'City Auto Care Multan', city: 'Multan', address: 'MDA Colony, Multan', latitude: 30.1990, longitude: 71.4680, services: ['repair','maintenance','inspection'] },
    { name: 'Shahbaz Motors Multan', city: 'Multan', address: 'Khanewal Road, Multan', latitude: 30.1928, longitude: 71.4506, services: ['repair','maintenance'] },
    { name: 'Prime Garage Multan', city: 'Multan', address: 'Bosan Road, Multan', latitude: 30.2112, longitude: 71.4878, services: ['inspection','repair'] }
  ];

  const hasBranches = await hasTable('service_center_branches');
  const created = [];
  for (const c of centers) {
    const existing = await pool.query('SELECT id FROM service_centers WHERE name = $1 LIMIT 1', [c.name]);
    let centerId;
    if (existing.rows.length) {
      centerId = existing.rows[0].id;
    } else {
      if (await hasColumn('service_centers', 'city')) {
        const { rows } = await pool.query(
          `INSERT INTO service_centers (name, city, address, latitude, longitude, services, status, owner_user_id)
           VALUES ($1,$2,$3,$4,$5,$6,'active',$7) RETURNING id`,
          [c.name, c.city, c.address, c.latitude, c.longitude, c.services, ownerUserId]
        );
        centerId = rows[0].id;
      } else {
        const { rows } = await pool.query(
          `INSERT INTO service_centers (name, status, trust_level, created_by)
           VALUES ($1,'active','medium',$2) RETURNING id`,
          [c.name, ownerUserId]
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
  console.log('✅ Default service centers seeded');
  return created;
}

async function seedExtensiveServiceCenters() {
  console.log('⏳ Seeding extensive service center list...');
  
  // Check if the necessary columns exist before attempting to seed
  const hasCity = await hasColumn('service_centers', 'city');
  const hasPhone = await hasColumn('service_centers', 'phone');
  const hasEmail = await hasColumn('service_centers', 'email');
  
  if (!hasCity) {
    console.log('⚠️  Skipping extensive service centers (schema not compatible)');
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
  console.log(`✅ Extensive service centers seeded (${inserted} new)`);
}

async function seedDemoUsers() {
  console.log('⏳ Seeding demo users...');
  const owners = [
    { email: 'owner@example.com', name: 'Demo Owner', first_name: 'Demo', last_name: 'Owner', password: 'OwnerPass123!' },
    { email: 'owner2@example.com', name: 'Fleet Owner', first_name: 'Fleet', last_name: 'Owner', password: 'Owner2Pass123!' }
  ];
  
  const services = [
    { email: 'service@example.com', name: 'Demo Service Center', first_name: 'Demo', last_name: 'Service', password: 'ServicePass123!' },
    { email: 'service2@example.com', name: 'Auto Repair Hub', first_name: 'Auto', last_name: 'Repair', password: 'Service2Pass123!' }
  ];

  const ownerIds = {};
  for (const owner of owners) {
    ownerIds[owner.email] = await upsertUser({ ...owner, role: 'owner' });
  }

  const serviceIds = {};
  for (const service of services) {
    serviceIds[service.email] = await upsertUser({ ...service, role: 'service_center' });
  }

  console.log('✅ Demo users seeded');
  return { ownerIds, serviceIds };
}

async function seedDemoVehicles(ownerIds) {
  console.log('⏳ Seeding demo vehicles...');
  const demoVehicles = [
    { ownerEmail: 'owner@example.com', vin: 'DEMOVIN1234567890', make: 'Honda', model: 'Civic', year: 2018, mileage: 52000 },
    { ownerEmail: 'owner@example.com', vin: 'DEMOVIN0987654321', make: 'Toyota', model: 'Corolla', year: 2020, mileage: 36000 },
    { ownerEmail: 'owner2@example.com', vin: 'DEMOVIN5555555555', make: 'Ford', model: 'Transit', year: 2021, mileage: 78000 }
  ];

  const vehicleIds = {};
  for (const vehicle of demoVehicles) {
    const existing = await pool.query('SELECT id FROM vehicles WHERE vin=$1 LIMIT 1', [vehicle.vin]);
    if (existing.rows.length) {
      vehicleIds[vehicle.vin] = existing.rows[0].id;
      continue;
    }
    const ins = await pool.query(
      'INSERT INTO vehicles (current_owner_id, vin, make, model, year, mileage) VALUES ($1,$2,$3,$4,$5,$6) RETURNING id',
      [ownerIds[vehicle.ownerEmail], vehicle.vin, vehicle.make, vehicle.model, vehicle.year, vehicle.mileage]
    );
    vehicleIds[vehicle.vin] = ins.rows[0].id;
  }
  console.log('✅ Demo vehicles seeded');
  return vehicleIds;
}

async function seedDemoServiceRecords(vehicleIds, serviceIds) {
  console.log('⏳ Seeding demo service records... (skipped - schema incompatible)');
  // Service records require service_center_id and branch_id which need complex setup
  // Skipping for now - can be manually created through the API
}

async function seedDemoMaintenanceSchedules(vehicleIds, serviceIds) {
  console.log('⏳ Seeding demo maintenance schedules... (skipped - schema incompatible)');
  // Maintenance schedules schema differs from demo data structure
  // Skipping for now - can be manually created through the API
}

async function run() {
  try {
    console.log('\n🌱 AutoTrack Database Seeding Started\n');

    // Seed default accounts
    const { accounts, ids } = await seedDefaultAccounts();

    // Seed default service centers
    const defaultCenters = await seedDefaultServiceCenters(ids['service1@autotrack.local']);

    // Seed demo users
    const { ownerIds, serviceIds } = await seedDemoUsers();

    // Seed realistic service centers with logins and richer profiles
    await seedRealWorldServiceCenters();

    // Seed extensive service center list
    await seedExtensiveServiceCenters();

    // Seed demo vehicles
    const vehicleIds = await seedDemoVehicles(ownerIds);

    // Seed demo service records
    await seedDemoServiceRecords(vehicleIds, serviceIds);

    // Seed demo maintenance schedules
    await seedDemoMaintenanceSchedules(vehicleIds, serviceIds);

    // Print summary
    console.log('\n✅ Seeding Complete!\n');
    console.log('📋 Default Accounts:');
    for (const a of accounts) {
      console.log(`  - ${a.email} / ${a.password} (${a.role})`);
    }
    console.log('\n📋 Demo Accounts:');
    console.log('  - owner@example.com / OwnerPass123! (owner)');
    console.log('  - owner2@example.com / Owner2Pass123! (owner)');
    console.log('  - service@example.com / ServicePass123! (service center)');
    console.log('  - service2@example.com / Service2Pass123! (service center)');
    console.log('\n📍 Service Centers: 3 default seeded + 4 real-world service center profiles');
    console.log('🚗 Demo Vehicles: 3 vehicles (Honda Civic, Toyota Corolla, Ford Transit)\n');

    process.exit(0);
  } catch (err) {
    console.error('❌ Seeding failed:', err);
    process.exit(1);
  }
}

run();
