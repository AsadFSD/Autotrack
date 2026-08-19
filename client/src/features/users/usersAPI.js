import axiosInstance from '../../services/axiosInstance';

export const usersAPI = {
  getById: async (userId) => {
    const response = await axiosInstance.get(`/users/${userId}`);
    return response.data.user;
  },
};