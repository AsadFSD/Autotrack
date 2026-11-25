const { Server } = require('socket.io');

let ioInstance = null;

function initSocket(server) {
  if (ioInstance) {
    return ioInstance;
  }

  const defaultOrigins = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    process.env.CLIENT_URL,
  ].filter(Boolean);

  const configuredOrigins = (process.env.ALLOWED_ORIGINS || defaultOrigins.join(','))
    .split(',')
    .map((origin) => origin.trim())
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

  ioInstance = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        if (!origin || isAllowedOrigin(origin)) {
          callback(null, true);
        } else {
          callback(new Error(`Socket CORS: origin ${origin} not allowed`));
        }
      },
      methods: ['GET', 'POST'],
      credentials: true,
    },
  });

  ioInstance.on('connection', (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    socket.on('joinRoom', (room) => {
      if (room) {
        socket.join(room);
      }
    });

    socket.on('disconnect', () => {
      console.log(`Socket disconnected: ${socket.id}`);
    });
  });

  return ioInstance;
}

function getIO() {
  if (!ioInstance) {
    throw new Error('Socket.io has not been initialized. Call initSocket(server) first.');
  }
  return ioInstance;
}

module.exports = {
  initSocket,
  getIO,
};
