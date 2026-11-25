import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

const getBaseSocketUrl = () => {
  if (import.meta.env.VITE_SOCKET_URL) {
    return import.meta.env.VITE_SOCKET_URL;
  }
  const apiUrl = import.meta.env.VITE_API_URL || '/api';
  if (apiUrl.startsWith('http://') || apiUrl.startsWith('https://')) {
    return apiUrl.replace(/\/api\/?$/, '');
  }
  if (typeof window !== 'undefined' && window.location?.origin) {
    return window.location.origin;
  }
  return 'http://localhost:5000';
};

const SOCKET_URL = getBaseSocketUrl();

let sharedSocket = null;
let isInitializing = false;
let globalFailures = 0;
const MAX_FAILURES_BEFORE_HALT = 4;

function getOrCreateSocket() {
  if (typeof window === 'undefined') return null;

  if (globalFailures >= MAX_FAILURES_BEFORE_HALT) {
    return sharedSocket;
  }

  if (sharedSocket || isInitializing) {
    return sharedSocket;
  }

  isInitializing = true;
  try {
    sharedSocket = io(SOCKET_URL, {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: 3,
      reconnectionDelay: 4000,
      reconnectionDelayMax: 12000,
      timeout: 7000,
      transports: ['polling', 'websocket'],
      autoConnect: true,
    });

    sharedSocket.on('connect', () => {
      globalFailures = 0;
    });

    sharedSocket.on('connect_error', () => {
      globalFailures += 1;
      if (globalFailures >= MAX_FAILURES_BEFORE_HALT) {
        if (sharedSocket && typeof sharedSocket.disconnect === 'function') {
          sharedSocket.disconnect();
        }
      }
    });
  } catch {
    globalFailures += 1;
  } finally {
    isInitializing = false;
  }

  return sharedSocket;
}

export const useSocket = () => {
  const [isConnected, setIsConnected] = useState(Boolean(sharedSocket?.connected));
  const [error, setError] = useState(null);

  useEffect(() => {
    const socket = getOrCreateSocket();
    if (!socket) return;

    setIsConnected(Boolean(socket.connected));

    const onConnect = () => {
      setIsConnected(true);
      setError(null);
    };

    const onDisconnect = () => {
      setIsConnected(false);
    };

    const onConnectError = (err) => {
      setIsConnected(false);
      setError(err?.message || 'Connection offline');
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onConnectError);

    const handleOnline = () => {
      globalFailures = 0;
      if (sharedSocket && typeof sharedSocket.connect === 'function') {
        sharedSocket.connect();
      }
    };

    const handlePageShow = () => {
      globalFailures = 0;
      if (sharedSocket && !sharedSocket.connected) {
        try {
          sharedSocket.connect();
        } catch {}
      }
    };

    const handlePageHide = (e) => {
      if (e.persisted && sharedSocket && typeof sharedSocket.disconnect === 'function') {
        try {
          sharedSocket.disconnect();
        } catch {}
      }
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('pageshow', handlePageShow);
    window.addEventListener('pagehide', handlePageHide);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onConnectError);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('pageshow', handlePageShow);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, []);

  return {
    socket: sharedSocket,
    isConnected,
    error,
  };
};
