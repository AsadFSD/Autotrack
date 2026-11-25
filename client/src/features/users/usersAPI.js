import axiosInstance from '../../services/axiosInstance';

export const usersAPI = {
  getById: async (userId) => {
    const clean = String(userId || '').trim().replace(/^@/, '');
    const response = await axiosInstance.get(`/users/${encodeURIComponent(clean)}`);
    return response.data.user;
  },

  getByUsername: async (username) => {
    const clean = String(username || '').trim().replace(/^@/, '');
    const response = await axiosInstance.get(`/users/${encodeURIComponent(clean)}`);
    return response.data.user;
  },

  checkUsername: async (username) => {
    const clean = String(username || '').trim().replace(/^@/, '');
    const response = await axiosInstance.get(`/users/check-username/${encodeURIComponent(clean)}`);
    return response.data;
  },
};
