import { useEffect, useRef, useState, useCallback } from 'react';
import { io } from 'socket.io-client';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || import.meta.env.VITE_SOCKET_FALLBACK_URL || API_URL.replace(/\/api\/?$/, '');
let sharedSocket = null;

export const useSocket = () => {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState(null);
  const socketRef = useRef(null);
  const reconnectAttemptsRef = useRef(0);
  const MAX_RECONNECT_ATTEMPTS = 5;
  const RECONNECT_DELAY = 5000; // 5 seconds

  const connect = useCallback(() => {
    if (!sharedSocket || !sharedSocket.connected) {
      sharedSocket = io(SOCKET_URL, {
        withCredentials: true,
        reconnection: true,
        reconnectionDelay: RECONNECT_DELAY,
        reconnectionDelayMax: 10000,
        reconnectionAttempts: MAX_RECONNECT_ATTEMPTS,
        transports: ['websocket', 'polling'],
      });

      sharedSocket.on('connect', () => {
        setIsConnected(true);
        setError(null);
        reconnectAttemptsRef.current = 0;
      });

      sharedSocket.on('disconnect', () => {
        setIsConnected(false);
      });

      sharedSocket.on('connect_error', (err) => {
        setError(err?.message || 'Connection error');
        reconnectAttemptsRef.current += 1;
      });

      sharedSocket.on('error', (err) => {
        console.error('Socket error:', err);
        setError(typeof err === 'string' ? err : err?.message || 'Socket error');
      });
    }
    socketRef.current = sharedSocket;
  }, []);

  useEffect(() => {
    connect();

    return () => {
      // Don't disconnect on unmount - keep socket alive for other components
    };
  }, [connect]);

  return {
    socket: socketRef.current,
    isConnected,
    error,
  };
};
