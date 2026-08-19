import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  centers:   [],
  cities:    [],
  selected:  null,
  userLat:   null,
  userLng:   null,
  userCity:  null,
  isLoading: false,
  error:     null,
};

const slice = createSlice({
  name: 'servicecenters',
  initialState,
  reducers: {
    setLoading:  (s)    => { s.isLoading = true;  s.error = null; },
    setError:    (s,a)  => { s.isLoading = false; s.error = a.payload; },
    setCenters:  (s,a)  => { s.isLoading = false; s.centers = a.payload; },
    setCities:   (s,a)  => { s.cities = a.payload; },
    setSelected: (s,a)  => { s.selected = a.payload; },
    setLocation: (s,a)  => { s.userLat = a.payload.lat; s.userLng = a.payload.lng; s.userCity = a.payload.city || null; },
    clearError:  (s)    => { s.error = null; },
  },
});

export const { setLoading, setError, setCenters, setCities, setSelected, setLocation, clearError } = slice.actions;
export default slice.reducer;
