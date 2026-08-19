import axiosInstance from '../../services/axiosInstance';

export const maintenanceAPI = {
  getAll: async (params = {}) => {
    const response = await axiosInstance.get('/maintenance', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await axiosInstance.get(`/maintenance/${id}`);
    // server may respond with { schedule } or direct object
    return response.data.schedule || response.data;
  },

  create: async (maintenanceData) => {
    const response = await axiosInstance.post('/maintenance', maintenanceData);
    return response.data.schedule || response.data;
  },

  update: async (id, maintenanceData) => {
    const response = await axiosInstance.put(`/maintenance/${id}`, maintenanceData);
    return response.data.schedule || response.data;
  },

  delete: async (id) => {
    const response = await axiosInstance.delete(`/maintenance/${id}`);
    return response.data;
  },

  complete: async (id, completionData) => {
    const response = await axiosInstance.post(`/maintenance/${id}/complete`, completionData);
    return response.data.schedule || response.data;
  },

  approve: async (id, data = {}) => {
    const response = await axiosInstance.post(`/maintenance/${id}/approve`, data);
    return response.data.schedule || response.data;
  },

  // Service center response: accept | reject | reschedule
  respond: async (id, payload = {}) => {
    const response = await axiosInstance.post(`/maintenance/${id}/respond`, payload);
    return response.data;
  },

  getOverdue: async () => {
    const response = await axiosInstance.get('/maintenance/overdue');
    return response.data;
  },
};