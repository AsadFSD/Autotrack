import api from '../../services/api';

export const emergencyAPI = {
  getCatalog: async (distanceKm = 3.5, serviceCenterId = null) => {
    let url = `/emergency/catalog?distance_km=${distanceKm}`;
    if (serviceCenterId) url += `&service_center_id=${serviceCenterId}`;
    const res = await api.get(url);
    return res.data;
  },

  getServiceCenterQueue: async (params = {}) => {
    const { status = 'all', search = '', page = 1, limit = 30 } = params;
    const query = new URLSearchParams({ status, search, page: String(page), limit: String(limit) }).toString();
    const res = await api.get(`/emergency/center/queue?${query}`);
    return res.data;
  },

  requestRescue: async (payload) => {
    const res = await api.post('/emergency/request', payload);
    return res.data;
  },

  getActiveDispatch: async () => {
    const res = await api.get('/emergency/active');
    return res.data;
  },

  getById: async (id) => {
    const res = await api.get(`/emergency/${id}`);
    return res.data;
  },

  updateStatus: async (id, payload) => {
    const res = await api.post(`/emergency/${id}/update-status`, payload);
    return res.data;
  },

  simulateStep: async (id) => {
    const res = await api.post(`/emergency/${id}/simulate-step`);
    return res.data;
  },

  cancel: async (id, reason) => {
    const res = await api.post(`/emergency/${id}/cancel`, { reason });
    return res.data;
  },

  getHistory: async (page = 1, limit = 20) => {
    const res = await api.get(`/emergency/history?page=${page}&limit=${limit}`);
    return res.data;
  }
};

export default emergencyAPI;
