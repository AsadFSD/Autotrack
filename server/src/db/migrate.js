const path = require('path');
const fs = require('fs');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
require('dotenv').config();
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
      console.log(`Database "${config.targetDb}" created successfully!\n`);
    } else {
      console.log(`Database "${config.targetDb}" verified.\n`);
    }
  } catch (err) {
    if (err.message && err.message.includes('already exists')) {
      console.log(`Database "${config.targetDb}" exists.\n`);
    } else {
      console.warn(`Note while checking database existence: ${err.message}`);
    }
  } finally {
    await adminPool.end();
  }
}

async function migrate() {
  console.log('Starting AutoTrack Database Migration & Initialization...\n');

  try {
    await ensureDatabaseExists();

    const { pool } = require('../config/db');

    await pool.query(`
      CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version VARCHAR(255) PRIMARY KEY,
        applied_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
      );
    `);

    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      console.log('Executing complete schema (schema.sql)...');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await pool.query(schemaSql);
      await pool.query(
        'INSERT INTO schema_migrations (version) VALUES ($1) ON CONFLICT (version) DO NOTHING',
        ['schema.sql']
      );
      console.log('Database schema created/verified successfully.\n');
    }

    console.log('\nAll database migrations executed successfully.');

    const withAdmin = process.argv.includes('--with-admin');
    if (withAdmin) {
      console.log('\n[--with-admin Flag Detected] Provisioning sole Admin account...');
      const bcrypt = require('bcrypt');
      const adminEmail = (process.env.ADMIN_EMAIL || 'admin@autotrack.local').toLowerCase().trim();
      const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@12345';
      const adminUsername = 'admin';
      const adminHash = await bcrypt.hash(adminPassword, 10);

      await pool.query(
        `INSERT INTO users (email, username, password_hash, first_name, last_name, name, role, is_active)
         VALUES ($1, $2, $3, 'System', 'Administrator', 'System Administrator', 'admin', true)
         ON CONFLICT (email) DO UPDATE SET 
           role = 'admin',
           username = $2,
           password_hash = $3,
           is_active = true`,
        [adminEmail, adminUsername, adminHash]
      );
      console.log(`Admin account verified: ${adminEmail} (@${adminUsername})`);
    }

    process.exit(0);
  } catch (err) {
    console.error('\nMigration failed:', err.message);
    process.exit(1);
  }
}

migrate();

