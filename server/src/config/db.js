const { Pool } = require('pg');

// Build pool configuration robustly and provide clearer errors when env is misconfigured.
const connectionString = process.env.DATABASE_URL;

function ensureString(name, val) {
  if (typeof val !== 'string' || val.length === 0) {
    throw new Error(`${name} must be a non-empty string`);
  }
  return val;
}

let pool;
try {
  if (connectionString) {
    ensureString('DATABASE_URL', connectionString);
    pool = new Pool({ connectionString });
  } else {
    // Fallback to individual PG_* env vars
    const host = process.env.PGHOST || 'localhost';
    const user = process.env.PGUSER || process.env.USER;
    const password = process.env.PGPASSWORD || process.env.PASSWORD;
    const database = process.env.PGDATABASE || process.env.PGDATABASE || 'postgres';
    const port = process.env.PGPORT || process.env.PG_PORT || 5432;

    if (!user) throw new Error('Postgres user not set (PGUSER)');
    if (!password || typeof password !== 'string') throw new Error('Postgres password not set or not a string (PGPASSWORD)');

    pool = new Pool({ host, user, password, database, port: Number(port) });
  }
} catch (err) {
  console.error('Database configuration error:', err.message);
  // Exit early with a helpful message so the developer knows to fix env vars.
  process.exit(1);
}

pool.on('error', (err) => {
  console.error('Unexpected error on idle client', err);
  process.exit(-1);
});

module.exports = { pool };
