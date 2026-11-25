import axiosInstance from '../../services/axiosInstance';

export const notificationAPI = {
  getAll: async (params = {}) => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('auth:token') || localStorage.getItem('authToken')) : null;
    if (!token) return { data: [], notifications: [], items: [], unreadCount: 0 };
    const response = await axiosInstance.get('/notifications', { params });
    return response.data;
  },

  getUnreadCount: async () => {
    const token = typeof window !== 'undefined' ? (localStorage.getItem('token') || localStorage.getItem('auth:token') || localStorage.getItem('authToken')) : null;
    if (!token) return { count: 0, unreadCount: 0 };
    try {
      const response = await axiosInstance.get('/notifications/unread/count');
      return response.data;
    } catch {
      return { count: 0, unreadCount: 0 };
    }
  },

  markAsRead: async (id) => {
    const response = await axiosInstance.patch(`/notifications/${id}/read`);
    return response.data;
  },
  markRead: async (ids = []) => {
    const response = await axiosInstance.post('/notifications/mark-read', { ids });
    return response.data;
  },

  markAllAsRead: async () => {
    const response = await axiosInstance.patch('/notifications/read-all');
    return response.data;
  },
  markAllRead: async () => {
    const response = await axiosInstance.patch('/notifications/read-all');
    return response.data;
  },

  delete: async (id) => {
    const response = await axiosInstance.delete(`/notifications/${id}`);
    return response.data;
  },

  deleteAll: async () => {
    const response = await axiosInstance.delete('/notifications');
    return response.data;
  },
};
