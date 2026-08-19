const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const path = require('path');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const { setCsrfCookie, verifyCsrf } = require('./middleware/csrf');
const { startOverdueNotificationJob } = require('./jobs/overdueNotificationJob');
const { startTrustScoreJob } = require('./jobs/trustScoreJob');
const { UPLOADS_DIR } = require('./middleware/upload');

const app = express();

// Restrict CORS to allowed origins
const configuredOrigins = (process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://127.0.0.1:5173,http://localhost:5174,http://127.0.0.1:5174,http://localhost:3000,http://127.0.0.1:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const isAllowedOrigin = (origin) => {
  if (!origin) return true;

  if (configuredOrigins.includes(origin)) return true;

  return /^(https?:\/\/)(localhost|127\.0\.0\.1|0\.0\.0\.0)(:\d+)?$/i.test(origin)
    || /^https?:\/\/192\.168\.(\d{1,3})\.(\d{1,3})(:\d+)?$/i.test(origin);
};

app.use(helmet());
app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (server-to-server, curl, Mobile apps)
    if (!origin || isAllowedOrigin(origin)) {
      callback(null, true);
    } else {
      callback(new Error(`CORS: origin ${origin} not allowed`));
    }
  },
  credentials: true,   // Required for HttpOnly cookie flow
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-csrf-token'],
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// CSRF protection: set token cookie, then validate on state-changing requests
app.use(setCsrfCookie);
app.use(verifyCsrf);

app.use('/uploads', express.static(UPLOADS_DIR));

app.use('/api', routes);

app.use(errorHandler);

startOverdueNotificationJob();
startTrustScoreJob();

module.exports = app;