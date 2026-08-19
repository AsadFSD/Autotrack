import axiosInstance from '../../services/axiosInstance';

const persistRefreshToken = (refreshToken) => {
  if (refreshToken) {
    localStorage.setItem('auth:refreshToken', refreshToken);
  } else {
    localStorage.removeItem('auth:refreshToken');
  }
};

const clearAuthSession = () => {
  localStorage.removeItem('auth:refreshToken');
  localStorage.removeItem('auth:user');
};

export const authAPI = {
  login: async (credentials) => {
    const response = await axiosInstance.post('/auth/login', credentials);
    persistRefreshToken(response.data?.refreshToken);
    if (response.data?.user) {
      localStorage.setItem('auth:user', JSON.stringify(response.data.user));
    }
    return response.data;
  },
  register: async (userData) => {
    const response = await axiosInstance.post('/auth/register', userData);
    persistRefreshToken(response.data?.refreshToken);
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