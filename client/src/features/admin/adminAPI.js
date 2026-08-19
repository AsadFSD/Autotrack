import axiosInstance from '../../services/axiosInstance';

export const adminAPI = {
  // ========== User Management ==========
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

  // ========== System Statistics ==========
  getDashboardStats: async () => {
    const response = await axiosInstance.get('/admin/stats');
    return response.data;
  },
  getOperationsOverview: async () => {
    const response = await axiosInstance.get('/admin/operations-overview');
    return response.data;
  },

  // ========== Audit Logs ==========
  getAuditLogs: async (params = {}) => {
    const response = await axiosInstance.get('/admin/audit-logs', { params });
    return response.data;
  },

  // ========== Service Center Performance ==========
  getServiceCenterPerformance: async (params = {}) => {
    const response = await axiosInstance.get('/admin/service-centers/performance', { params });
    return response.data;
  },

  // ========== Admin Service Center Management ==========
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

  // ========== Governance & Disputes ==========
  getDisputes: async (params = {}) => {
    const response = await axiosInstance.get('/admin/disputes', { params });
    return response.data;
  },
  resolveDispute: async (id, data) => {
    const response = await axiosInstance.patch(`/admin/disputes/${id}`, data);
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
};