import axiosInstance from '../../services/axiosInstance';

export const emailAPI = {
  getLogs:           async (params = {}) => { const r = await axiosInstance.get('/email/logs', { params }); return r.data; },
  getPreferences:    async ()            => { const r = await axiosInstance.get('/email/preferences'); return r.data.email_prefs; },
  updatePreferences: async (prefs)       => { const r = await axiosInstance.put('/email/preferences', prefs); return r.data.email_prefs; },
  sendTest:          async (type, to)    => { const r = await axiosInstance.post('/email/send-test', { type, to }); return r.data; },
};
