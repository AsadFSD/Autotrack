import api from './api';

export const paymentsAPI = {
  calculateQuote: async (params) => {
    const res = await api.post('/payments/calculate-quote', params);
    return res.data;
  },

  processPayment: async (payload) => {
    const res = await api.post('/payments/process', payload);
    return res.data;
  },

  getHistory: async (page = 1, limit = 20) => {
    const res = await api.get(`/payments/history?page=${page}&limit=${limit}`);
    return res.data;
  },

  getById: async (id) => {
    const res = await api.get(`/payments/${id}`);
    return res.data;
  },

  getRevenueAnalytics: async () => {
    const res = await api.get('/payments/revenue-analytics');
    return res.data;
  },

  getPending: async () => {
    const res = await api.get('/payments/pending');
    return res.data;
  },

  createReceipt: async (payload) => {
    const res = await api.post('/payments/create-receipt', payload);
    return res.data;
  }
};

export default paymentsAPI;
