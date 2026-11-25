const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const { setCsrfCookie, verifyCsrf } = require('./middleware/csrf');
const { startOverdueNotificationJob } = require('./jobs/overdueNotificationJob');
const { UPLOADS_DIR } = require('./middleware/upload');

const app = express();

app.set('trust proxy', true);

const defaultOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.CLIENT_URL,
].filter(Boolean);

const configuredOrigins = (process.env.ALLOWED_ORIGINS || defaultOrigins.join(','))
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin || origin === 'null') return true;
  const cleanOrigin = origin.replace(/\/+$/, '');
  if (configuredOrigins.some((o) => o.replace(/\/+$/, '') === cleanOrigin)) return true;

  try {
    const hostname = new URL(origin).hostname.toLowerCase();
    if (hostname.endsWith('.ngrok-free.dev') || hostname.endsWith('.ngrok-free.app') || hostname.endsWith('.ngrok.io')) return true;
    if (hostname.includes('ngrok')) return true;
    if (hostname.endsWith('.run.app')) return true;
  } catch {
  }

  return /^(https?:\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(origin)
    || /^https?:\/\/192\.168\.\d{1,3}\.\d{1,3}(:\d+)?$/i.test(origin)
    || /^https?:\/\/10\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?$/i.test(origin)
    || /^https?:\/\/172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}(:\d+)?$/i.test(origin);
};

app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,   
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token', 'X-CSRF-Token', 'x-xsrf-token', 'ngrok-skip-browser-warning'],
  exposedHeaders: ['x-csrf-token', 'X-CSRF-Token', 'authorization'],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

app.use(setCsrfCookie);
app.use(verifyCsrf);

app.use('/uploads', express.static(UPLOADS_DIR));

app.use('/api', routes);

app.use(errorHandler);

startOverdueNotificationJob();

module.exports = app;