import axiosInstance from '../../services/axiosInstance';

export const adminAPI = {
  getAllUsers: async (params = {}) => {
    const response = await axiosInstance.get('/users', { params });
    return response.data;
  },

  getUserById: async (id) => {
    const response = await axiosInstance.get(`/users/${id}`);
    return response.data;
  },

  updateUser: async (id, userData) => {
    const response = await axiosInstance.put(`/users/${id}`, userData);
    return response.data;
  },

  toggleUserStatus: async (id) => {
    const response = await axiosInstance.patch(`/admin/users/${id}/toggle-status`);
    return response.data;
  },

  deleteUser: async (id) => {
    const response = await axiosInstance.delete(`/users/${id}`);
    return response.data;
  },

  getDashboardStats: async () => {
    const response = await axiosInstance.get('/admin/stats');
    return response.data;
  },
  getOperationsOverview: async () => {
    const response = await axiosInstance.get('/admin/operations-overview');
    return response.data;
  },

  getAuditLogs: async (params = {}) => {
    const response = await axiosInstance.get('/admin/audit-logs', { params });
    return response.data;
  },

  getServiceCenterPerformance: async (params = {}) => {
    const response = await axiosInstance.get('/admin/service-centers/performance', { params });
    return response.data;
  },

  listServiceCenters: async (params = {}) => {
    const response = await axiosInstance.get('/admin/service-centers', { params });
    return response.data;
  },
  createServiceCenter: async (payload) => {
    const response = await axiosInstance.post('/admin/service-centers', payload);
    return response.data;
  },
  getServiceCenter: async (id) => {
    const response = await axiosInstance.get(`/admin/service-centers/${id}`);
    return response.data;
  },
  updateServiceCenter: async (id, payload) => {
    const response = await axiosInstance.put(`/admin/service-centers/${id}`, payload);
    return response.data;
  },
  deleteServiceCenter: async (id) => {
    const response = await axiosInstance.delete(`/admin/service-centers/${id}`);
    return response.data;
  },

  getFlaggedMembers: async () => {
    const response = await axiosInstance.get('/admin/members/flagged');
    return response.data;
  },
  unflagMember: async (id) => {
    const response = await axiosInstance.patch(`/admin/members/${id}/unflag`);
    return response.data;
  },
  getSuspendedCenters: async () => {
    const response = await axiosInstance.get('/admin/service-centers/suspended');
    return response.data;
  },
  suspendServiceCenter: async (id, data) => {
    const response = await axiosInstance.patch(`/admin/service-centers/${id}/suspend`, data);
    return response.data;
  },
  reactivateServiceCenter: async (id) => {
    const response = await axiosInstance.patch(`/admin/service-centers/${id}/reactivate`);
    return response.data;
  },
  createBranch: async (serviceCenterId, data) => {
    const response = await axiosInstance.post(`/admin/service-centers/${serviceCenterId}/branches`, data);
    return response.data;
  },
  listBranches: async (serviceCenterId) => {
    const response = await axiosInstance.get(`/admin/service-centers/${serviceCenterId}/branches`);
    return response.data;
  },
};