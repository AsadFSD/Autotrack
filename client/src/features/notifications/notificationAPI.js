import axiosInstance from '../../services/axiosInstance';

export const notificationAPI = {
  // Get all notifications for the current user
  getAll: async (params = {}) => {
    const response = await axiosInstance.get('/notifications', { params });
    return response.data;
  },

  // Get unread count
  getUnreadCount: async () => {
    const response = await axiosInstance.get('/notifications/unread/count');
    return response.data;
  },

  // Mark a notification as read
  markAsRead: async (id) => {
    const response = await axiosInstance.patch(`/notifications/${id}/read`);
    return response.data;
  },
  // Backward-compatible alias used by slice thunk
  markRead: async (ids = []) => {
    const response = await axiosInstance.post('/notifications/mark-read', { ids });
    return response.data;
  },

  // Mark all notifications as read
  markAllAsRead: async () => {
    const response = await axiosInstance.patch('/notifications/read-all');
    return response.data;
  },
  // Backward-compatible alias used by slice thunk
  markAllRead: async () => {
    const response = await axiosInstance.patch('/notifications/read-all');
    return response.data;
  },

  // Delete a notification
  delete: async (id) => {
    const response = await axiosInstance.delete(`/notifications/${id}`);
    return response.data;
  },

  // Delete all notifications
  deleteAll: async () => {
    const response = await axiosInstance.delete('/notifications');
    return response.data;
  },
};