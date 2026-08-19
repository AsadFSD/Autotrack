import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  services: [],
  currentService: null,
  isLoading: false,
  error: null,
  totalCount: 0,
};

const servicesSlice = createSlice({
  name: 'services',
  initialState,
  reducers: {
    fetchServicesStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    // ✅ Cleaned up payload mapping to handle arrays directly
    fetchServicesSuccess: (state, action) => {
      state.isLoading = false;
      state.services = Array.isArray(action.payload) ? action.payload : (action.payload.records || []);
      state.totalCount = action.payload.total || action.payload.length || 0;
    },
    fetchServicesFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    fetchServiceByIdStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchServiceByIdSuccess: (state, action) => {
      state.isLoading = false;
      state.currentService = action.payload;
    },
    fetchServiceByIdFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    createServiceStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    createServiceSuccess: (state, action) => {
      state.isLoading = false;
      state.services.push(action.payload);
    },
    createServiceFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateServiceStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateServiceSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.services.findIndex(s => s.id === action.payload.id);
      if (index !== -1) state.services[index] = action.payload;
      if (state.currentService?.id === action.payload.id) state.currentService = action.payload;
    },
    updateServiceFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteServiceStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteServiceSuccess: (state, action) => {
      state.isLoading = false;
      state.services = state.services.filter(s => s.id !== action.payload);
      if (state.currentService?.id === action.payload) state.currentService = null;
    },
    deleteServiceFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  fetchServicesStart, fetchServicesSuccess, fetchServicesFailure,
  fetchServiceByIdStart, fetchServiceByIdSuccess, fetchServiceByIdFailure,
  createServiceStart, createServiceSuccess, createServiceFailure,
  updateServiceStart, updateServiceSuccess, updateServiceFailure,
  deleteServiceStart, deleteServiceSuccess, deleteServiceFailure,
  clearError,
} = servicesSlice.actions;

export default servicesSlice.reducer;