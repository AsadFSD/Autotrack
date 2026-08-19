import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  users: [],
  selectedUser: null,
  stats: null,
  auditLogs: [],
  serviceCenterPerformance: [],
  isLoading: false,
  error: null,
  totalUsers: 0,
  totalLogs: 0,
};

const adminSlice = createSlice({
  name: 'admin',
  initialState,
  reducers: {
    fetchUsersStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchUsersSuccess: (state, action) => {
      state.isLoading = false;
      state.users = action.payload.users || action.payload;
      state.totalUsers = action.payload.total || action.payload.length;
    },
    fetchUsersFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    fetchUserByIdStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchUserByIdSuccess: (state, action) => {
      state.isLoading = false;
      state.selectedUser = action.payload;
    },
    fetchUserByIdFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    updateUserStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    updateUserSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.users.findIndex(u => u.id === action.payload.id);
      if (index !== -1) state.users[index] = action.payload;
      if (state.selectedUser?.id === action.payload.id) state.selectedUser = action.payload;
    },
    updateUserFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    toggleUserStatusStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    toggleUserStatusSuccess: (state, action) => {
      state.isLoading = false;
      const index = state.users.findIndex(u => u.id === action.payload.id);
      if (index !== -1) state.users[index] = action.payload;
      if (state.selectedUser?.id === action.payload.id) state.selectedUser = action.payload;
    },
    toggleUserStatusFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    deleteUserStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    deleteUserSuccess: (state, action) => {
      state.isLoading = false;
      state.users = state.users.filter(u => u.id !== action.payload);
      if (state.selectedUser?.id === action.payload) state.selectedUser = null;
    },
    deleteUserFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    // Statistics
    fetchStatsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchStatsSuccess: (state, action) => {
      state.isLoading = false;
      state.stats = action.payload;
    },
    fetchStatsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    // Audit Logs
    fetchAuditLogsStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchAuditLogsSuccess: (state, action) => {
      state.isLoading = false;
      state.auditLogs = action.payload.logs || action.payload;
      state.totalLogs = action.payload.total || action.payload.length;
    },
    fetchAuditLogsFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    // Service Center Performance
    fetchServiceCenterPerformanceStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    fetchServiceCenterPerformanceSuccess: (state, action) => {
      state.isLoading = false;
      state.serviceCenterPerformance = action.payload;
    },
    fetchServiceCenterPerformanceFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },

    clearError: (state) => {
      state.error = null;
    },
  },
});

export const {
  fetchUsersStart,
  fetchUsersSuccess,
  fetchUsersFailure,
  fetchUserByIdStart,
  fetchUserByIdSuccess,
  fetchUserByIdFailure,
  updateUserStart,
  updateUserSuccess,
  updateUserFailure,
  toggleUserStatusStart,
  toggleUserStatusSuccess,
  toggleUserStatusFailure,
  deleteUserStart,
  deleteUserSuccess,
  deleteUserFailure,
  fetchStatsStart,
  fetchStatsSuccess,
  fetchStatsFailure,
  fetchAuditLogsStart,
  fetchAuditLogsSuccess,
  fetchAuditLogsFailure,
  fetchServiceCenterPerformanceStart,
  fetchServiceCenterPerformanceSuccess,
  fetchServiceCenterPerformanceFailure,
  clearError,
} = adminSlice.actions;

export default adminSlice.reducer;