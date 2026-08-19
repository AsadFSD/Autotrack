import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import { emailAPI } from './emailAPI';

export const fetchPreferences = createAsyncThunk(
  'email/fetchPreferences',
  async (_, { rejectWithValue }) => {
    try { return await emailAPI.getPreferences(); }
    catch (err) { return rejectWithValue(err.response?.data?.message || 'Failed'); }
  }
);

export const updatePreferences = createAsyncThunk(
  'email/updatePreferences',
  async (prefs, { rejectWithValue }) => {
    try { return await emailAPI.updatePreferences(prefs); }
    catch (err) { return rejectWithValue(err.response?.data?.message || 'Failed'); }
  }
);

const emailSlice = createSlice({
  name: 'email',
  initialState: { preferences: {}, logs: [], isLoading: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchPreferences.pending,    s      => { s.isLoading = true;  s.error = null; })
      .addCase(fetchPreferences.fulfilled,  (s, a) => { s.isLoading = false; s.preferences = a.payload || {}; })
      .addCase(fetchPreferences.rejected,   (s, a) => { s.isLoading = false; s.error = a.payload; })
      .addCase(updatePreferences.pending,   s      => { s.isLoading = true; })
      .addCase(updatePreferences.fulfilled, (s, a) => { s.isLoading = false; s.preferences = a.payload || {}; })
      .addCase(updatePreferences.rejected,  (s, a) => { s.isLoading = false; s.error = a.payload; });
  },
});

export default emailSlice.reducer;
