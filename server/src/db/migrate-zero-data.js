const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config();
const bcrypt = require('bcrypt');
const { Pool } = require('pg');

function getDbConfig() {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString && connectionString.trim().length > 0) {
    try {
      const url = new URL(connectionString);
      return {
        host: url.hostname || 'localhost',
        port: Number(url.port || 5432),
        user: decodeURIComponent(url.username || 'postgres'),
        password: decodeURIComponent(url.password || ''),
        targetDb: url.pathname ? url.pathname.replace(/^\//, '') : 'autotrack',
        ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false
      };
    } catch {
    }
  }

  return {
    host: process.env.PGHOST || process.env.DB_HOST || 'localhost',
    port: Number(process.env.PGPORT || process.env.DB_PORT || 5432),
    user: process.env.PGUSER || process.env.DB_USER || process.env.USER || 'postgres',
    password: process.env.PGPASSWORD || process.env.DB_PASSWORD || process.env.PASSWORD || '',
    targetDb: process.env.PGDATABASE || process.env.DB_NAME || 'autotrack',
    ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false
  };
}

async function ensureDatabaseExists() {
  const config = getDbConfig();

  const adminConfig = {
    host: config.host,
    port: config.port,
    user: config.user,
    database: 'postgres',
    ssl: config.ssl
  };

  if (config.password !== undefined && config.password !== null && config.password !== '') {
    adminConfig.password = String(config.password);
  }

  const adminPool = new Pool(adminConfig);

  try {
    const res = await adminPool.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [config.targetDb]
    );

    if (res.rowCount === 0) {
      console.log(`Database "${config.targetDb}" not found. Creating database "${config.targetDb}"...`);
      await adminPool.query(`CREATE DATABASE "${config.targetDb}"`);
      console.log(`Database "${config.targetDb}" created successfully.\n`);
    } else {
      console.log(`Database "${config.targetDb}" verified.\n`);
    }
  } catch (err) {
    if (err.message && err.message.includes('already exists')) {
      console.log(`Database "${config.targetDb}" exists.\n`);
    } else {
      console.warn(`Note during database check: ${err.message}`);
    }
  } finally {
    await adminPool.end();
  }
}

async function migrateZeroData() {
  console.log(' AutoTrack (Clean Admin-Only DB)   ');

  try {
    await ensureDatabaseExists();

    const { pool } = require('../config/db');

    console.log('1. Initializing core database migrations...');
    await pool.query(`
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);
    console.log('   Core extensions verified.\n');

    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      console.log('2. Executing Complete Database Schema (schema.sql)...');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schemaSql);
      await pool.query(
        'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
        ['schema.sql']
      );
      console.log('   All tables, constraints, indexes, and triggers successfully established.\n');
    }

    console.log('4. Synchronizing runtime schema & constraint alignment...');
    const { runMigrations } = require('../config/migrations');
    if (typeof runMigrations === 'function') {
      await runMigrations();
    }
    console.log('   Runtime schema alignment completed.\n');

    const isCleanMode = process.argv.includes('--clean') || process.argv.includes('--force');
    if (isCleanMode) {
      console.log('\n5. [--clean flag detected] Purging all pre-existing records...');
      await pool.query(`
        DELETE FROM service_records;
        DELETE FROM maintenance_counter_offers;
        DELETE FROM maintenance_schedules;
        DELETE FROM emergency_dispatches;
        DELETE FROM payments;
        DELETE FROM reviews;
        DELETE FROM service_center_members;
        DELETE FROM service_center_branches;
        DELETE FROM service_centers;
        DELETE FROM vehicle_ownership_history;
        DELETE FROM vehicle_transfer_logs;
        DELETE FROM vehicle_transfers;
        DELETE FROM vehicles;
        DELETE FROM notifications;
        DELETE FROM refresh_tokens;
        DELETE FROM audit_logs;
        DELETE FROM users;
      `);
      console.log('   Purged all tables to true zero-data state.');
    }

    const withAdmin = process.argv.includes('--with-admin');
    if (withAdmin) {
      console.log('\n6. [--with-admin flag detected] Provisioning initial Administrator account...');
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@autotrack.local').toLowerCase().trim();
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
      const adminUsername = 'admin';
      const adminHash = await bcrypt.hash(adminPassword, 10);

      const adminCheck = await pool.query(
        'SELECT id FROM users WHERE email = $1 OR username = $2',
        [adminEmail, adminUsername]
      );

      if (adminCheck.rows.length > 0) {
        await pool.query(
          `UPDATE users SET 
            role = 'admin', 
            username = $1, 
            name = 'System Administrator',
            first_name = 'System',
            last_name = 'Administrator',
            is_active = true,
            password_hash = $2,
            updated_at = NOW()
          WHERE id = $3`,
          [adminUsername, adminHash, adminCheck.rows[0].id]
        );
        console.log(`   Admin account updated: ${adminEmail} (@${adminUsername})`);
      } else {
        await pool.query(
          `INSERT INTO users (
            email, 
            username, 
            password_hash, 
            first_name, 
            last_name, 
            name, 
            role, 
            is_active
          ) VALUES ($1, $2, $3, 'System', 'Administrator', 'System Administrator', 'admin', true)`,
          [adminEmail, adminUsername, adminHash]
        );
        console.log(`   Admin account created: ${adminEmail} (@${adminUsername})`);
      }
    } else {
      console.log('5. Zero-Data Mode: No users or service centers created (pure empty schema).');
    }

    console.log(' Zero-Data Database Table Audit Verification:                   ');

    const tablesToAudit = [
      'users',
      'vehicles',
      'vehicle_transfers',
      'vehicle_ownership_history',
      'service_centers',
      'service_center_branches',
      'service_center_members',
      'maintenance_schedules',
      'service_records',
      'emergency_dispatches',
      'payments',
      'notifications',
      'audit_logs'
    ];

    for (const tbl of tablesToAudit) {
      try {
        const { rows } = await pool.query(`SELECT COUNT(*)::int as count FROM ${tbl}`);
        const cnt = rows[0]?.count ?? 0;
        console.log(`   Table "${tbl.padEnd(28)}": ${cnt} row(s)`);
      } catch (tblErr) {
        console.log(`   Table "${tbl.padEnd(28)}": [Notice: ${tblErr.message}]`);
      }
    }

    console.log(' Zero-Data Setup Complete! Database schema fully initialized.   ');

    if (withAdmin) {
      console.log(' Admin Login Credentials:');
      console.log(`   - Email:    ${process.env.ADMIN_EMAIL || 'admin@autotrack.local'}`);
      console.log('   - Handle:   @admin');
      console.log(`   - Password: ${process.env.ADMIN_PASSWORD || 'Admin@12345'}`);
      console.log('   - Role:     admin\n');
    }

    process.exit(0);
  } catch (err) {
    console.error('\nZero-Data Migration Failed:', err);
    process.exit(1);
  }
}

migrateZeroData();
