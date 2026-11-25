import { createSlice } from '@reduxjs/toolkit';

const maintenanceSlice = createSlice({
  name: 'maintenance',
  initialState: {
    maintenance: [],
    currentSchedule: null,
    isLoading: false,
    error: null,
  },
  reducers: {
    fetchMaintenanceStart: (state) => { state.isLoading = true; state.error = null; },
    fetchMaintenanceSuccess: (state, action) => { state.isLoading = false; state.maintenance = action.payload; },
    fetchMaintenanceFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    fetchScheduleByIdStart: (state) => { state.isLoading = true; state.error = null; },
    fetchScheduleByIdSuccess: (state, action) => { state.isLoading = false; state.currentSchedule = action.payload; },
    fetchScheduleByIdFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    createScheduleStart: (state) => { state.isLoading = true; state.error = null; },
    createScheduleSuccess: (state, action) => { state.isLoading = false; state.maintenance.push(action.payload); },
    createScheduleFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    updateScheduleStart: (state) => { state.isLoading = true; state.error = null; },
    updateScheduleSuccess: (state, action) => {
      state.isLoading = false;
      const idx = state.maintenance.findIndex(s => s.id === action.payload.id);
      if (idx !== -1) state.maintenance[idx] = action.payload;
      if (state.currentSchedule?.id === action.payload.id) state.currentSchedule = action.payload;
    },
    updateScheduleFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    deleteScheduleStart: (state) => { state.isLoading = true; state.error = null; },
    deleteScheduleSuccess: (state, action) => { state.isLoading = false; state.maintenance = state.maintenance.filter(s => s.id !== action.payload); },
    deleteScheduleFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    completeScheduleStart: (state) => { state.isLoading = true; state.error = null; },
    completeScheduleSuccess: (state, action) => {
      state.isLoading = false;
      const idx = state.maintenance.findIndex(s => s.id === action.payload.id);
      if (idx !== -1) state.maintenance[idx] = action.payload;
      if (state.currentSchedule?.id === action.payload.id) state.currentSchedule = action.payload;
    },
    completeScheduleFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    approveScheduleStart: (state) => { state.isLoading = true; state.error = null; },
    approveScheduleSuccess: (state, action) => {
      state.isLoading = false;
      const idx = state.maintenance.findIndex(s => s.id === action.payload.id);
      if (idx !== -1) state.maintenance[idx] = action.payload;
      if (state.currentSchedule?.id === action.payload.id) state.currentSchedule = action.payload;
    },
    approveScheduleFailure: (state, action) => { state.isLoading = false; state.error = action.payload; },
    clearError: (state) => { state.error = null; },
  },
});

export const {
  fetchMaintenanceStart, fetchMaintenanceSuccess, fetchMaintenanceFailure,
  fetchScheduleByIdStart, fetchScheduleByIdSuccess, fetchScheduleByIdFailure,
  createScheduleStart, createScheduleSuccess, createScheduleFailure,
  updateScheduleStart, updateScheduleSuccess, updateScheduleFailure,
  deleteScheduleStart, deleteScheduleSuccess, deleteScheduleFailure,
  completeScheduleStart, completeScheduleSuccess, completeScheduleFailure,
  approveScheduleStart, approveScheduleSuccess, approveScheduleFailure,
  clearError,
} = maintenanceSlice.actions;

export default maintenanceSlice.reducer;
