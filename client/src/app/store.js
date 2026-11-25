import { configureStore } from '@reduxjs/toolkit';
import authReducer          from '../features/auth/authSlice';
import vehiclesReducer      from '../features/vehicles/vehiclesSlice';
import servicesReducer      from '../features/services/servicesSlice';
import maintenanceReducer   from '../features/maintenance/maintenanceSlice';
import notificationsReducer from '../features/notifications/notificationSlice';
import adminReducer         from '../features/admin/adminSlice';
import serviceCentersReducer from '../features/servicecenters/serviceCentersSlice';

export const store = configureStore({
  reducer: {
    auth:            authReducer,
    vehicles:        vehiclesReducer,
    services:        servicesReducer,
    maintenance:     maintenanceReducer,
    notifications:   notificationsReducer,
    admin:           adminReducer,
    servicecenters:  serviceCentersReducer,
  },
});
