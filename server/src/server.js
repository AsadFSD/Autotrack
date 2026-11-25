const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });
require('dotenv').config();
const app = require('./app');
const { initSocket } = require('./socket');
const { runMigrations } = require('./config/migrations');

const PORT = process.env.BACKEND_PORT || (process.env.PORT && process.env.PORT !== '8080' ? process.env.PORT : 5000);

async function start() {
  await runMigrations();
  
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });

  const io = initSocket(server);
  app.set('io', io);
}

start().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
