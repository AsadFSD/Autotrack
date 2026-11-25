import axiosInstance from '../../services/axiosInstance';

export const serviceCentersAPI = {
  getNearby: async ({ lat, lng, radius = 50, service_type = null, specialty = null }) => {
    const r = await axiosInstance.get('/service-centers/nearby', { params: { lat, lng, radius, service_type, specialty } });
    return r.data;
  },
  getByCity: async (city) => {
    const r = await axiosInstance.get('/service-centers/by-city', { params: { city } });
    return r.data;
  },
  getCities: async () => {
    const r = await axiosInstance.get('/service-centers/cities');
    return r.data;
  },
  getAll: async (params = {}) => {
    const r = await axiosInstance.get('/service-centers', { params });
    return r.data;
  },
  getById: async (id) => {
    const r = await axiosInstance.get(`/service-centers/${id}`);
    return r.data.center;
  },
  addReview: async (id, rating, comment = null) => {
    const r = await axiosInstance.post(`/service-centers/${id}/review`, { rating, comment });
    return r.data.review;
  },
  getMine: async () => {
    const r = await axiosInstance.get('/service-centers/mine');
    return r.data.center;
  },
  createMine: async (data) => {
    const r = await axiosInstance.post('/service-centers/mine', data);
    return r.data.center;
  },
  updateMine: async (data) => {
    const r = await axiosInstance.put('/service-centers/mine', data);
    return r.data.center;
  },
  calculateCharges: async (params = {}) => {
    const r = await axiosInstance.post('/service-centers/calculate-charges', params);
    return r.data;
  },
};
