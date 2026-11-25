import axios from 'axios';

function getCookie(name) {
  if (typeof document === 'undefined') return null;
  const match = document.cookie.match(new RegExp('(^|;\\s*)(' + name + ')=([^;]*)'));
  return match ? decodeURIComponent(match[3]) : null;
}

let cachedCsrfToken = null;

const axiosInstance = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

axiosInstance.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('token') || localStorage.getItem('auth:token') || localStorage.getItem('authToken');
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch {
    }

    try {
      const csrf = getCookie('csrf-token') || cachedCsrfToken || localStorage.getItem('csrfToken');
      if (csrf && config.headers) {
        config.headers['x-csrf-token'] = csrf;
      }
    } catch {
    }

    return config;
  },
  (error) => Promise.reject(error)
);

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

function clearAuthAndRedirectToLogin() {
  try {
    localStorage.removeItem('token');
    localStorage.removeItem('auth:token');
    localStorage.removeItem('authToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('auth:refreshToken');
    localStorage.removeItem('user');
    localStorage.removeItem('auth:user');
  } catch {}

  if (typeof window !== 'undefined') {
    const pathname = window.location.pathname;
    if (!pathname.startsWith('/login') && !pathname.startsWith('/register') && pathname !== '/') {
      const current = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `/login?expired=true&redirect=${current}`;
    }
  }
}

axiosInstance.interceptors.response.use(
  (response) => {
    const newCsrf = response.headers?.['x-csrf-token'] || response.headers?.['X-CSRF-Token'];
    if (newCsrf) {
      cachedCsrfToken = newCsrf;
      try {
        localStorage.setItem('csrfToken', newCsrf);
      } catch {}
    }
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401) {
      const requestUrl = originalRequest?.url || '';

      if (requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')) {
        return Promise.reject(error);
      }

      if (requestUrl.includes('/notifications/unread')) {
        return Promise.resolve({ data: { count: 0, unreadCount: 0 } });
      }

      if (requestUrl.includes('/auth/refresh')) {
        clearAuthAndRedirectToLogin();
        return Promise.reject(error);
      }

      if (originalRequest?._retry) {
        clearAuthAndRedirectToLogin();
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            originalRequest.headers.Authorization = `Bearer ${token}`;
            return axiosInstance(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = localStorage.getItem('refreshToken') || localStorage.getItem('auth:refreshToken');
      if (!refreshToken) {
        isRefreshing = false;
        clearAuthAndRedirectToLogin();
        return Promise.reject(error);
      }

      try {
        const apiBase = import.meta.env.VITE_API_URL || '/api';
        const refreshRes = await axios.post(`${apiBase}/auth/refresh`, { refreshToken }, { withCredentials: true });
        const newToken = refreshRes.data?.token || refreshRes.data?.accessToken;
        const newRefresh = refreshRes.data?.refreshToken;

        if (newToken) {
          try {
            localStorage.setItem('token', newToken);
            localStorage.setItem('auth:token', newToken);
            localStorage.setItem('authToken', newToken);
            if (newRefresh) {
              localStorage.setItem('refreshToken', newRefresh);
              localStorage.setItem('auth:refreshToken', newRefresh);
            }
          } catch {}

          originalRequest.headers.Authorization = `Bearer ${newToken}`;
          processQueue(null, newToken);
          isRefreshing = false;
          return axiosInstance(originalRequest);
        } else {
          throw new Error('No access token returned from refresh');
        }
      } catch (refreshErr) {
        processQueue(refreshErr, null);
        isRefreshing = false;
        clearAuthAndRedirectToLogin();
        return Promise.reject(refreshErr);
      }
    }

    return Promise.reject(error);
  }
);

export default axiosInstance;
