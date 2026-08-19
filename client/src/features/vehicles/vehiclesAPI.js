import axiosInstance from '../../services/axiosInstance';

export const vehiclesAPI = {
  getAll: async (params = {}) => {
    const response = await axiosInstance.get('/vehicles', { params });
    return {
      vehicles: response.data.data || response.data.vehicles || [],
      total: response.data.total || 0,
      page: response.data.page || 1,
      limit: response.data.limit || 20,
      totalPages: response.data.totalPages || 1
    };
  },

  // ✅ FIX: Made robust to handle different response shapes (array vs nested object)
  searchByVin: async (vin) => {
    const response = await axiosInstance.get('/vehicles', { params: { vin } });
    const data = response.data.data || response.data.vehicles || response.data;
    return Array.isArray(data) && data.length > 0 ? data[0] : null;
  },

  searchByOwner: async (ownerId, params = {}) => {
    const response = await axiosInstance.get('/vehicles', { params: { owner_id: ownerId, ...params } });
    return {
      vehicles: response.data.data || response.data.vehicles || [],
      total: response.data.total || 0,
      page: response.data.page || 1,
      limit: response.data.limit || 20,
      totalPages: response.data.totalPages || 1
    };
  },

  getById: async (id) => {
    const response = await axiosInstance.get(`/vehicles/${id}`);
    // ✅ FIX: Removed console.log that was spamming the browser console
    
    if (response.data?.data) return response.data.data;
    if (response.data?.vehicle) return response.data.vehicle;
    if (response.data?.success && !response.data?.data && !response.data?.vehicle) {
      throw new Error('Empty vehicle response');
    }
    return response.data;
  },

  create: async (vehicleData) => {
    const response = await axiosInstance.post('/vehicles', vehicleData);
    return response.data.data || response.data.vehicle;
  },

  update: async (id, vehicleData) => {
    const response = await axiosInstance.put(`/vehicles/${id}`, vehicleData);
    return response.data.data || response.data.vehicle;
  },

  delete: async (id) => {
    const response = await axiosInstance.delete(`/vehicles/${id}`);
    return response.data;
  },

  getOwnershipHistory: async (id) => {
    const response = await axiosInstance.get(`/vehicles/${id}/ownership`);
    return response.data;
  },

  getByOwner: async (ownerId, params = {}) => {
    const response = await axiosInstance.get('/vehicles', { params: { owner_id: ownerId, ...params } });
    return response.data.data || response.data.vehicles || [];
  },

  transferVehicle: async (vehicleId, transferData) => {
    const response = await axiosInstance.post(`/vehicles/${vehicleId}/transfer`, transferData);
    return response.data;
  },

  initiateTransfer: async (vehicleId, transferData) => {
    const response = await axiosInstance.post(`/vehicles/${vehicleId}/transfer/initiate`, transferData);
    return response.data;
  },

  acceptTransfer: async (vehicleId, transferId) => {
    const response = await axiosInstance.post(`/vehicles/${vehicleId}/transfer/accept`, { transferId });
    return response.data;
  },

  rejectTransfer: async (vehicleId, transferId) => {
    const response = await axiosInstance.post(`/vehicles/${vehicleId}/transfer/reject`, { transferId });
    return response.data;
  },

  getPendingTransfers: async (params = {}) => {
    const response = await axiosInstance.get('/vehicles/transfers/pending', { params });
    return {
      transfers: response.data.data || [],
      total: response.data.total || 0,
      page: response.data.page || 1,
      limit: response.data.limit || 20,
      totalPages: response.data.totalPages || 1
    };
  },

  getTransferHistory: async (vehicleId, params = {}) => {
    const response = await axiosInstance.get(`/vehicles/${vehicleId}/transfer-history`, { params });
    return {
      transfers: response.data.data || [],
      total: response.data.total || 0,
      page: response.data.page || 1,
      limit: response.data.limit || 20,
      totalPages: response.data.totalPages || 1
    };
  },
};