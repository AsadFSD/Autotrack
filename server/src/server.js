require('dotenv').config();
const app = require('./app');
const { initSocket } = require('./socket');
const { pool } = require('./config/db');
const { hasColumn } = require('./utils/schemaCompat');

const PORT = process.env.PORT || 4000;

// Run migrations before starting server
async function runMigrations() {
  try {
    // Add payload column to notifications if it doesn't exist
    const hasPayload = await hasColumn('notifications', 'payload');
    if (!hasPayload) {
      console.log('Adding payload column to notifications table...');
      await pool.query(`ALTER TABLE notifications ADD COLUMN payload JSONB DEFAULT '{}'::jsonb`);
      console.log('✅ Added payload column to notifications table');
    }
  } catch (err) {
    console.error('Migration error:', err.message);
  }
}

async function start() {
  await runMigrations();
  
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`✅ Server running on http://0.0.0.0:${PORT}`);
    console.log(`📱 Network access: http://192.168.18.14:${PORT}`);
  });

  const io = initSocket(server);
  app.set('io', io);
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
