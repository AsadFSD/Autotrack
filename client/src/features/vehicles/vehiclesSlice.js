import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  vehicles: [],
  currentVehicle: null,
  isLoading: false,
  error: null,
  totalCount: 0,
  currentPage: 1,
  totalPages: 1,
  itemsPerPage: 10,
};

const vehiclesSlice = createSlice({
  name: 'vehicles',
  initialState,
  reducers: {
    fetchVehiclesStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchVehiclesSuccess: (state, action) => {
      state.isLoading = false;
      state.vehicles = action.payload.vehicles || action.payload;
      state.totalCount = action.payload.total || action.payload.length;
      state.currentPage = action.payload.page || 1;
      state.totalPages = Math.ceil(state.totalCount / (action.payload.limit || state.itemsPerPage));
      state.itemsPerPage = action.payload.limit || state.itemsPerPage;
    },
    fetchVehiclesFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    fetchVehicleByIdStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchVehicleByIdSuccess: (state, action) => {
      state.isLoading = false;
      state.currentVehicle = action.payload;
    },
    fetchVehicleByIdFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    createVehicleStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    createVehicleSuccess: (state, action) => {
      state.isLoading = false;
      state.vehicles.push(action.payload);
    },
    createVehicleFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    updateVehicleStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateVehicleSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.vehicles.findIndex(v => v.id === action.payload.id);
      if (index !== -1) state.vehicles[index] = action.payload;
      if (state.currentVehicle?.id === action.payload.id) state.currentVehicle = action.payload;
    },
    updateVehicleFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    deleteVehicleStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteVehicleSuccess: (state, action) => {
      state.isLoading = false;
      state.vehicles = state.vehicles.filter(v => v.id !== action.payload);
      if (state.currentVehicle?.id === action.payload) state.currentVehicle = null;
    },
    deleteVehicleFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    setPage: (state, action) => {
      state.currentPage = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  fetchVehiclesStart,
  fetchVehiclesSuccess,
  fetchVehiclesFailure,
  fetchVehicleByIdStart,
  fetchVehicleByIdSuccess,
  fetchVehicleByIdFailure,
  createVehicleStart,
  createVehicleSuccess,
  createVehicleFailure,
  updateVehicleStart,
  updateVehicleSuccess,
  updateVehicleFailure,
  deleteVehicleStart,
  deleteVehicleSuccess,
  deleteVehicleFailure,
  setPage,   // Don't forget to export it!
  clearError,
} = vehiclesSlice.actions;

export default vehiclesSlice.reducer;