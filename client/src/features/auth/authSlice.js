import { createSlice } from '@reduxjs/toolkit';

const getInitialUser = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem('auth:user') || localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const initialState = {
  user: getInitialUser(),
  isLoading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    loginStart: (state) => {
      state.isLoading = true;
      state.error = null;
    },
    loginSuccess: (state, action) => {
      state.isLoading = false;
      const user = action.payload?.user || action.payload;
      state.user = user;
      try {
        if (user) {
          localStorage.setItem('auth:user', JSON.stringify(user));
          localStorage.setItem('user', JSON.stringify(user));
        }
      } catch {}
    },
    loginFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.user = null;
      try {
        localStorage.removeItem('auth:user');
        localStorage.removeItem('user');
        localStorage.removeItem('auth:token');
        localStorage.removeItem('token');
        localStorage.removeItem('authToken');
        localStorage.removeItem('auth:refreshToken');
        localStorage.removeItem('refreshToken');
      } catch {}
    },
  },
});

export const { loginStart, loginSuccess, loginFailure, logout } = authSlice.actions;
export default authSlice.reducer;