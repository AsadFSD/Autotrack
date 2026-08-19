import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,  // Only store user info, not token (which is in HttpOnly cookie)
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
      state.user = action.payload.user;
      // Token is now stored in HttpOnly cookie, not in state
    },
    loginFailure: (state, action) => {
      state.isLoading = false;
      state.error = action.payload;
    },
    logout: (state) => {
      state.user = null;
      // Token will be cleared from HttpOnly cookie via res.clearCookie on backend
    },
  },
});

export const { loginStart, loginSuccess, loginFailure, logout } = authSlice.actions;
export default authSlice.reducer;