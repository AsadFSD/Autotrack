import axios from 'axios';

const primaryBaseURL = import.meta.env.VITE_API_URL || 'http://localhost:4000/api';
const fallbackBaseURL = import.meta.env.VITE_FALLBACK_API_URL || 'http://192.168.18.14:4000/api';

const createClient = (baseURL) => {
  const client = axios.create({
    baseURL,
    headers: { 'Content-Type': 'application/json' },
    withCredentials: true,
  });

  client.interceptors.request.use(
    (config) => {
      const method = (config.method || 'get').toLowerCase();
      if (!['get', 'head', 'options'].includes(method)) {
        const csrfToken = document.cookie
          .split('; ')
          .find(row => row.startsWith('csrf-token='))
          ?.split('=')[1];

        if (csrfToken) {
          config.headers['x-csrf-token'] = csrfToken;
        }
      }
      return config;
    },
    (error) => Promise.reject(error)
  );

  return client;
};

const primaryClient = createClient(primaryBaseURL);
const fallbackClient = createClient(fallbackBaseURL);

let refreshPromise = null;

const clearSession = () => {
  localStorage.removeItem('auth:refreshToken');
  localStorage.removeItem('auth:user');
  if (!window.location.pathname.includes('/login') && !window.location.pathname.includes('/register')) {
    window.location.href = '/login';
  }
};

const tryRefreshAccessToken = async () => {
  if (refreshPromise) return refreshPromise;

  const refreshToken = localStorage.getItem('auth:refreshToken');
  if (!refreshToken) {
    throw new Error('No refresh token available');
  }

  refreshPromise = primaryClient.post('/auth/refresh', { refreshToken })
    .then((response) => {
      const nextRefreshToken = response?.data?.refreshToken;
      if (nextRefreshToken) {
        localStorage.setItem('auth:refreshToken', nextRefreshToken);
      }
      return response;
    })
    .catch((error) => {
      clearSession();
      throw error;
    })
    .finally(() => {
      refreshPromise = null;
    });

  return refreshPromise;
};

const axiosInstance = new Proxy(primaryClient, {
  get(target, prop, receiver) {
    if (prop === 'request') {
      return async (config) => {
        try {
          return await target.request(config);
        } catch (error) {
          const isNetworkIssue = error.code === 'ERR_NETWORK' || error.message?.includes('Network Error') || error.message?.includes('ERR_CONNECTION_REFUSED');
          const shouldRetryWithFallback = isNetworkIssue && config?.url && !config._retry && !config._usedFallback;
          if (!shouldRetryWithFallback) throw error;

          config._retry = true;
          config._usedFallback = true;
          return fallbackClient.request({ ...config, baseURL: fallbackBaseURL });
        }
      };
    }

    if (prop === 'get') {
      return (url, config) => target.request({ ...config, method: 'get', url });
    }

    if (prop === 'post') {
      return (url, data, config) => target.request({ ...config, method: 'post', url, data });
    }

    if (prop === 'put') {
      return (url, data, config) => target.request({ ...config, method: 'put', url, data });
    }

    if (prop === 'patch') {
      return (url, data, config) => target.request({ ...config, method: 'patch', url, data });
    }

    if (prop === 'delete') {
      return (url, config) => target.request({ ...config, method: 'delete', url });
    }

    return Reflect.get(target, prop, receiver);
  },
});

primaryClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalConfig = error.config || {};
    const isRefreshRequest = originalConfig.url?.includes('/auth/refresh');
    const isAuthRequest = ['/auth/login', '/auth/register', '/auth/forgot-password', '/auth/reset-password'].some((path) => originalConfig.url?.includes(path));

    if (error.response?.status === 401 && !originalConfig._retry && !isRefreshRequest && !isAuthRequest) {
      try {
        await tryRefreshAccessToken();
        originalConfig._retry = true;
        return primaryClient.request(originalConfig);
      } catch (refreshError) {
        return Promise.reject(refreshError);
      }
    }

    if (error.response?.status === 401 && !window.location.pathname.includes('/login')) {
      clearSession();
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
