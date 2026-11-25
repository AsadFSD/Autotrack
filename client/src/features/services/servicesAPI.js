import axiosInstance from '../../services/axiosInstance';
import { techniciansAPI } from '../servicecenters/techniciansAPI';

const normalizeRecord = (record) => ({
    ...record,
    service_date: record.service_date || record.date || record.created_at,
    vehicle: record.vehicle || null,
    assigned_members: record.assigned_members || [],
  });

  const normalizeRecords = (data) => {
    const records = data.records || data.services || data;
    if (Array.isArray(records)) {
      return records.map(normalizeRecord);
    }
    return [];
  };

  export const servicesAPI = {
    getAll: async (params = {}) => {
    const response = await axiosInstance.get('/services', { params });
    const records = normalizeRecords(response.data);
    return {
      records,
      total: response.data.total || records.length,
      page: response.data.page || 1,
      limit: response.data.limit || params.limit || records.length
    };
  },

  getByVehicle: async (vehicleId, params = {}) => {
    const response = await axiosInstance.get(`/vehicles/${vehicleId}/services`, { params });
    return normalizeRecords(response.data);
  },

  getById: async (id) => {
    const response = await axiosInstance.get(`/services/${id}`);
    const record = response.data.service || response.data;
    return normalizeRecord(record);
  },

  getByUser: async (userId, params = {}) => {
    const response = await axiosInstance.get(`/services/user/${userId}`, { params });
    const records = normalizeRecords(response.data);
    return {
      records,
      total: response.data.total || records.length,
      page: response.data.page || 1,
      limit: response.data.limit || params.limit || records.length
    };
  },

  create: async (vehicleId, serviceData) => {
    const response = await axiosInstance.post(`/vehicles/${vehicleId}/services`, serviceData);
    return normalizeRecord(response.data.service);
  },

  update: async (id, serviceData) => {
    const response = await axiosInstance.put(`/services/${id}`, serviceData);
    return normalizeRecord(response.data.service);
  },

  delete: async (id) => {
    const response = await axiosInstance.delete(`/services/${id}`);
    return response.data;
  },

  uploadInvoice: async (id, file) => {
    const formData = new FormData();
    formData.append('invoice', file);
    const response = await axiosInstance.post(`/services/${id}/invoice`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  assignTechnician: async (id, assignmentData) => {
    const response = await axiosInstance.post(`/services/${id}/assignments`, assignmentData);
    return response.data;
  },

  getWorkshopMembers: async (params = {}) => {
    try {
      const techs = await techniciansAPI.getTechnicians(params);
      return techs.map((t) => ({
        id: t.id,
        member_id: t.id,
        name: t.name,
        member_name: t.name,
        first_name: t.name,
        last_name: '',
        role: t.role,
        phone: t.phone,
        status: t.status,
        specialties: t.specialties,
      }));
    } catch {
      return [];
    }
  },
};