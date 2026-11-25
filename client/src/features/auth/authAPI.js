import axiosInstance from '../../services/axiosInstance';

const persistRefreshToken = (refreshToken) => {
  try {
    if (refreshToken) {
      localStorage.setItem('auth:refreshToken', refreshToken);
      localStorage.setItem('refreshToken', refreshToken);
    } else {
      localStorage.removeItem('auth:refreshToken');
      localStorage.removeItem('refreshToken');
    }
  } catch {}
};

const persistAccessToken = (token) => {
  try {
    if (token) {
      localStorage.setItem('auth:token', token);
      localStorage.setItem('token', token);
      localStorage.setItem('authToken', token);
    } else {
      localStorage.removeItem('auth:token');
      localStorage.removeItem('token');
      localStorage.removeItem('authToken');
    }
  } catch {}
};

const clearAuthSession = () => {
  try {
    localStorage.removeItem('auth:refreshToken');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('auth:token');
    localStorage.removeItem('token');
    localStorage.removeItem('authToken');
    localStorage.removeItem('auth:user');
    localStorage.removeItem('user');
  } catch {}
};

export const authAPI = {
  login: async (credentials) => {
    const response = await axiosInstance.post('/auth/login', credentials);
    persistRefreshToken(response.data?.refreshToken);
    persistAccessToken(response.data?.token || response.data?.accessToken);
    if (response.data?.user) {
      localStorage.setItem('auth:user', JSON.stringify(response.data.user));
    }
    return response.data;
  },
  register: async (userData) => {
    const response = await axiosInstance.post('/auth/register', userData);
    persistRefreshToken(response.data?.refreshToken);
    persistAccessToken(response.data?.token || response.data?.accessToken);
    if (response.data?.user) {
      localStorage.setItem('auth:user', JSON.stringify(response.data.user));
    }
    return response.data;
  },
  logout: async () => {
    try {
      const response = await axiosInstance.post('/auth/logout', { refreshToken: localStorage.getItem('auth:refreshToken') || null });
      return response.data;
    } finally {
      clearAuthSession();
    }
  },
  getProfile: async () => {
    const response = await axiosInstance.get('/auth/profile');
    return response.data;
  },
  forgotPassword: async (email) => {
    const response = await axiosInstance.post('/auth/forgot-password', { email });
    return response.data;
  },
  resetPassword: async ({ token, password }) => {
    const response = await axiosInstance.post('/auth/reset-password', { token, password });
    return response.data;
  },
};