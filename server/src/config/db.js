require('dotenv').config();
const { Pool } = require('pg');

if (!process.env.DATABASE_URL) {
  console.error('[db] ❌ DATABASE_URL is missing in your .env file!');
  process.exit(1); 
}

console.log('[db] Initializing PostgreSQL connection pool...');

const poolInstance = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.PGSSL === 'true' ? { rejectUnauthorized: false } : false,

});

poolInstance.connect((err, client, release) => {
  if (err) {
    console.error('[db] Failed to connect to PostgreSQL:', err.message);
    process.exit(1); 
  } else {
    console.log('[db] Successfully connected to PostgreSQL!');
    release(); 
  }
});

poolInstance.on('error', (err) => {
  console.error('[db] Unexpected error on idle PostgreSQL client:', err.message);
});

module.exports = { pool: poolInstance };