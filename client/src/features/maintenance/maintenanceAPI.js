import axiosInstance from '../../services/axiosInstance';

export const maintenanceAPI = {
  getAll: async (params = {}) => {
    const response = await axiosInstance.get('/maintenance', { params });
    return response.data;
  },

  getAssignedSchedules: async (params = {}) => {
    const response = await axiosInstance.get('/maintenance/assigned', { params });
    return response.data;
  },

  getById: async (id) => {
    const response = await axiosInstance.get(`/maintenance/${id}`);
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

  respond: async (id, payload = {}) => {
    const response = await axiosInstance.post(`/maintenance/${id}/respond`, payload);
    return response.data;
  },

  getOverdue: async () => {
    const response = await axiosInstance.get('/maintenance/overdue');
    return response.data;
  },

  calculateCharges: async ({ distance_km, service_center_id, customer_lat, customer_lng, base_inspection_fee }) => {
    const response = await axiosInstance.post('/maintenance/calculate-charges', {
      distance_km,
      service_center_id,
      customer_lat,
      customer_lng,
      base_inspection_fee
    });
    return response.data;
  },
};