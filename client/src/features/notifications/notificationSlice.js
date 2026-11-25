import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { notificationAPI } from './notificationAPI';

export const fetchNotifications = createAsyncThunk(
  'notifications/fetch',
  async (_, { rejectWithValue }) => {
    try {
      const data = await notificationAPI.getAll();
      return data.notifications || [];
    } catch (err) {
      return rejectWithValue(err.response?.data?.message);
    }
  }
);

export const fetchUnreadCount = createAsyncThunk(
  'notifications/fetchUnreadCount',
  async (_, { rejectWithValue }) => {
    try {
      const data = await notificationAPI.getUnreadCount();
      return data.count || 0;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message);
    }
  }
);

export const markRead = createAsyncThunk(
  'notifications/markRead',
  async (ids, { rejectWithValue }) => {
    try {
      await notificationAPI.markRead(ids);
      return ids;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message);
    }
  }
);

export const markAllAsRead = createAsyncThunk(
  'notifications/markAllAsRead',
  async (_, { rejectWithValue }) => {
    try {
      await notificationAPI.markAllRead();
      return;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message);
    }
  }
);

export const deleteNotification = createAsyncThunk(
  'notifications/delete',
  async (id, { rejectWithValue }) => {
    try {
      await notificationAPI.delete(id);
      return id;
    } catch (err) {
      return rejectWithValue(err.response?.data?.message);
    }
  }
);

const parseCount = (payload) => {
  if (typeof payload === 'number') return Math.max(0, Math.min(999, payload));
  if (payload && typeof payload === 'object') {
    if (typeof payload.count === 'number') return Math.max(0, Math.min(999, payload.count));
    if (typeof payload.unreadCount === 'number') return Math.max(0, Math.min(999, payload.unreadCount));
    if (typeof payload.cnt === 'number') return Math.max(0, Math.min(999, payload.cnt));
  }
  return 0;
};

const normalizeList = (raw) => {
  const arr = Array.isArray(raw) ? raw : (raw?.data || raw?.notifications || raw?.items || []);
  return arr.map(n => ({
    ...n,
    read: Boolean(n.read_at || n.read || n.status === 'read')
  }));
};

const notificationSlice = createSlice({
  name: 'notifications',
  initialState: { 
    list: [], 
    unreadCount: 0,
    loading: false, 
    error: null 
  },
  reducers: {
    addNotification: (state, action) => {
      if (!action.payload) return;
      const notif = {
        ...action.payload,
        read: Boolean(action.payload.read_at || action.payload.read || action.payload.status === 'read')
      };
      const alreadyExists = state.list.some(n => n.id === notif.id);
      state.list = [notif, ...state.list.filter(n => n.id !== notif.id)].slice(0, 50); 
      if (!notif.read && !alreadyExists) {
        state.unreadCount = Math.max(0, Math.min(999, (state.unreadCount || 0) + 1));
      }
    },
    clearError: (state) => { state.error = null; },
    fetchUnreadCountStart: () => {},
    fetchUnreadCountSuccess: (state, action) => {
      state.loading = false;
      state.unreadCount = parseCount(action.payload);
    },
    fetchUnreadCountFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    fetchNotificationsStart: (state) => { state.loading = true; },
    fetchNotificationsSuccess: (state, action) => {
      state.loading = false;
      const normalized = normalizeList(action.payload);
      state.list = normalized;
      state.unreadCount = normalized.filter(n => !n.read).length;
    },
    fetchNotificationsFailure: (state, action) => {
      state.loading = false;
      state.error = action.payload;
    },
    markReadStart: () => {},
    markReadSuccess: (state, action) => {
      const ids = Array.isArray(action.payload) ? action.payload : [action.payload];
      state.list = state.list.map(n =>
        ids.includes(n.id) ? { ...n, read: true, read_at: n.read_at || new Date().toISOString() } : n
      );
      state.unreadCount = state.list.filter(n => !n.read).length;
    },
    markReadFailure: (state, action) => {
      state.error = action.payload;
    },
    markAsReadStart: () => {},
    markAsReadSuccess: (state, action) => {
      const id = action.payload;
      state.list = state.list.map(n =>
        n.id === id ? { ...n, read: true, read_at: n.read_at || new Date().toISOString() } : n
      );
      state.unreadCount = state.list.filter(n => !n.read).length;
    },
    markAsReadFailure: (state, action) => {
      state.error = action.payload;
    },
    markAllAsReadStart: () => {},
    markAllAsReadSuccess: (state) => {
      state.list = state.list.map(n => ({ ...n, read: true, read_at: n.read_at || new Date().toISOString() }));
      state.unreadCount = 0;
    },
    markAllAsReadFailure: (state, action) => {
      state.error = action.payload;
    },
    deleteNotificationStart: () => {},
    deleteNotificationSuccess: (state, action) => {
      state.list = state.list.filter(n => n.id !== action.payload);
      state.unreadCount = state.list.filter(n => !n.read).length;
    },
    deleteNotificationFailure: (state, action) => {
      state.error = action.payload;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchNotifications.pending, (state) => { state.loading = true; })
      .addCase(fetchNotifications.fulfilled, (state, action) => {
        state.loading = false;
        const normalized = normalizeList(action.payload);
        state.list = normalized;
        state.unreadCount = normalized.filter(n => !n.read).length;
      })
      .addCase(fetchNotifications.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(fetchUnreadCount.fulfilled, (state, action) => {
        state.unreadCount = parseCount(action.payload);
      })
      .addCase(markRead.fulfilled, (state, action) => {
        const ids = Array.isArray(action.payload) ? action.payload : [action.payload];
        state.list = state.list.map(n =>
          ids.includes(n.id) ? { ...n, read: true, read_at: n.read_at || new Date().toISOString() } : n
        );
        state.unreadCount = state.list.filter(n => !n.read).length;
      })
      .addCase(markAllAsRead.fulfilled, (state) => {
        state.list = state.list.map(n => ({ ...n, read: true, read_at: n.read_at || new Date().toISOString() }));
        state.unreadCount = 0;
      })
      .addCase(deleteNotification.fulfilled, (state, action) => {
        state.list = state.list.filter(n => n.id !== action.payload);
        state.unreadCount = state.list.filter(n => !n.read).length;
      });
  },
});

export const { 
  addNotification, clearError,
  fetchUnreadCountStart, fetchUnreadCountSuccess, fetchUnreadCountFailure,
  fetchNotificationsStart, fetchNotificationsSuccess, fetchNotificationsFailure,
  markReadStart, markReadSuccess, markReadFailure,
  markAsReadStart, markAsReadSuccess, markAsReadFailure,
  markAllAsReadStart, markAllAsReadSuccess, markAllAsReadFailure,
  deleteNotificationStart, deleteNotificationSuccess, deleteNotificationFailure
} = notificationSlice.actions;

export default notificationSlice.reducer;
