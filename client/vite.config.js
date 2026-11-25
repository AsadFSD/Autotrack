import { defineConfig, createLogger } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const customLogger = createLogger();
const originalError = customLogger.error;
customLogger.error = (msg, options) => {
  if (typeof msg === 'string' && (msg.includes('http proxy error') || msg.includes('ECONNREFUSED'))) {
    return;
  }
  originalError(msg, options);
};

export default defineConfig({
  customLogger,
  optimizeDeps: {
    include: ["leaflet", "react-leaflet"]
  },
  plugins: [react(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    allowedHosts: [
      '.ngrok-free.dev',
      '.ngrok-free.app',
      '.ngrok.io'
    ],
    proxy: {
      '/api': {
        target: (process.env.BACKEND_URL || (process.env.VITE_API_URL && process.env.VITE_API_URL.startsWith('http') ? process.env.VITE_API_URL : null) || 'http://localhost:5000'),
        changeOrigin: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('error', (_err, _req, res) => {
            if (res && !res.headersSent && typeof res.writeHead === 'function') {
              res.writeHead(503, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ message: 'Backend service is not running or unreachable at port 5000.' }));
            }
          });
        },
      },
      '/socket.io': {
        target: (process.env.BACKEND_URL || (process.env.VITE_SOCKET_URL && process.env.VITE_SOCKET_URL.startsWith('http') ? process.env.VITE_SOCKET_URL : null) || (process.env.VITE_API_URL && process.env.VITE_API_URL.startsWith('http') ? process.env.VITE_API_URL : null) || 'http://localhost:5000'),
        changeOrigin: true,
        ws: true,
        secure: false,
        configure: (proxy) => {
          proxy.on('error', (_err, _req, _res) => {});
        },
      },
    },
  },
  build: {
    sourcemap: false,
    minify: 'esbuild',
    chunkSizeWarningLimit: 800,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('leaflet') || id.includes('react-leaflet')) return 'map';
            if (id.includes('socket.io-client')) return 'socket';
          }
        },
      },
    },
  },
});
