import { createBrowserRouter, Navigate } from 'react-router-dom';
import React, { Suspense, lazy } from 'react';
import ErrorPage           from '../components/common/ErrorPage';
import MaintenanceRedirect from '../components/common/MaintenanceRedirect';
import DashboardLayout     from '../components/layout/DashboardLayout';
import HomeOrRedirect      from '../components/auth/HomeOrRedirect';
import RequireAuth         from '../components/auth/RequireAuth';

const PageLoader = () => (
  <div style={{ height:'60vh', display:'flex', alignItems:'center', justifyContent:'center', color:'#1e40af', fontWeight:600 }}>
    Loading…
  </div>
);

const Login = lazy(() => import('../features/auth/pages/Login'));
const Register = lazy(() => import('../features/auth/pages/Register'));
const ResetPassword = lazy(() => import('../features/auth/pages/ResetPassword'));
const ServiceCenterSignup = lazy(() => import('../features/servicecenters/pages/ServiceCenterSignup'));
const NearbyServices = lazy(() => import('../features/servicecenters/pages/NearbyServices'));
const Dashboard = lazy(() => import('../features/dashboard/pages/Dashboard'));
const Vehicles = lazy(() => import('../features/vehicles/pages/Vehicles'));
const VehicleForm = lazy(() => import('../features/vehicles/pages/VehicleForm'));
const TransferVehicle = lazy(() => import('../features/vehicles/pages/TransferVehicle'));
const VehicleDetails = lazy(() => import('../features/vehicles/pages/VehicleDetails'));
const Services = lazy(() => import('../features/services/pages/Services'));
const ServiceForm = lazy(() => import('../features/services/pages/ServiceForm'));
const ServiceDetails = lazy(() => import('../features/services/pages/ServiceDetails'));
const Maintenance = lazy(() => import('../features/maintenance/pages/Maintenance'));
const MaintenanceForm = lazy(() => import('../features/maintenance/pages/MaintenanceForm'));
const MaintenanceDetails = lazy(() => import('../features/maintenance/pages/MaintenanceDetails'));
const Notifications = lazy(() => import('../features/notifications/pages/Notifications'));
const Profile = lazy(() => import('../features/auth/pages/Profile'));
const Admin = lazy(() => import('../features/admin/pages/Admin'));
const EmergencyDispatchPage = lazy(() => import('../features/emergency/pages/EmergencyDispatchPage'));
const PaymentHistoryPage = lazy(() => import('../features/payments/pages/PaymentHistoryPage'));
const RevenueAnalyticsPage = lazy(() => import('../features/revenue/pages/RevenueAnalyticsPage'));

const withSuspense = (Component) => (
  <Suspense fallback={<PageLoader />}>
    <Component />
  </Suspense>
);

export const router = createBrowserRouter([
  { path: '/', element: <HomeOrRedirect /> },
  { path: '/login',    element: withSuspense(Login)    },
  { path: '/register', element: withSuspense(Register) },
  { path: '/reset-password',  element: withSuspense(ResetPassword) },
  { path: '/forgot-password', element: withSuspense(ResetPassword) },
  { path: '/service-center/signup', element: withSuspense(ServiceCenterSignup) },

  {
    path: '/dashboard/service-centers',
    element: <RequireAuth><DashboardLayout /></RequireAuth>,
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: withSuspense(NearbyServices) },
    ],
  },
  {
    path: '/dashboard',
    element: <RequireAuth><DashboardLayout /></RequireAuth>,
    errorElement: <ErrorPage />,
    children: [
      { index: true,                             element: withSuspense(Dashboard) },
      { path: 'vehicles',                         element: withSuspense(Vehicles) },
      { path: 'vehicles/new',                     element: withSuspense(VehicleForm) },
      { path: 'vehicles/transfer',                element: withSuspense(TransferVehicle) },
      { path: 'vehicles/:id',                     element: withSuspense(VehicleDetails) },
      { path: 'vehicles/:id/edit',                element: withSuspense(VehicleForm) },
      { path: 'vehicles/:vehicleId/services',     element: withSuspense(Services) },
      { path: 'vehicles/:vehicleId/services/new', element: withSuspense(ServiceForm) },
      { path: 'services',                         element: withSuspense(Services) },
      { path: 'services/new',                     element: <Navigate to="/dashboard/services?action=new" replace /> },
      { path: 'services/:id',                     element: withSuspense(ServiceDetails) },
      { path: 'services/:id/edit',                element: withSuspense(ServiceForm) },
      { path: 'maintenance',                      element: withSuspense(Maintenance) },
      { path: 'maintenance/calendar',             element: <Navigate to="/dashboard/maintenance?view=calendar" replace /> },
      { path: 'maintenance/new',                  element: withSuspense(MaintenanceForm) },
      { path: 'maintenance/assigned',             element: <Navigate to="/dashboard/maintenance" replace /> },
      { path: 'maintenance/:id',                  element: withSuspense(MaintenanceDetails) },
      { path: 'maintenance/:id/edit',             element: withSuspense(MaintenanceForm) },
      { path: 'notifications',                    element: withSuspense(Notifications) },
      { path: 'profile',                          element: withSuspense(Profile) },
      { path: 'admin',                            element: <RequireAuth allowedRoles={['admin']}>{withSuspense(Admin)}</RequireAuth> },
      { path: 'service-centers',                  element: withSuspense(NearbyServices) },
      { path: 'service-centers/settings',         element: <Navigate to="/dashboard/profile" replace /> },
      { path: 'service-centers/mine/settings',    element: <Navigate to="/dashboard/profile" replace /> },
      { path: 'service-center/settings',         element: <Navigate to="/dashboard/profile" replace /> },
      { path: 'mine/settings',                    element: <Navigate to="/dashboard/profile" replace /> },
      { path: 'settings',                         element: <Navigate to="/dashboard/profile" replace /> },
      { path: 'email-preferences',                element: <Navigate to="/dashboard/profile?tab=preferences" replace /> },
      { path: 'emergency',                        element: withSuspense(EmergencyDispatchPage) },
      { path: 'emergency-dispatch',               element: withSuspense(EmergencyDispatchPage) },
      { path: 'payments',                         element: withSuspense(PaymentHistoryPage) },
      { path: 'revenue',                          element: <RequireAuth allowedRoles={['service_center', 'admin']}>{withSuspense(RevenueAnalyticsPage)}</RequireAuth> },
    ],
  },

  { path: '/vehicles',                     element: <Navigate to="/dashboard/vehicles"        replace /> },
  { path: '/services',                     element: <Navigate to="/dashboard/services"        replace /> },
  { path: '/services/new',                 element: <Navigate to="/dashboard/services?action=new" replace /> },
  { path: '/notifications',                element: <Navigate to="/dashboard/notifications"    replace /> },
  { path: '/maintenance',                  element: <Navigate to="/dashboard/maintenance"      replace /> },
  { path: '/maintenance/calendar',         element: <Navigate to="/dashboard/maintenance?view=calendar" replace /> },
  { path: '/maintenance/assigned',         element: <Navigate to="/dashboard/maintenance"      replace /> },
  { path: '/profile',                      element: <Navigate to="/dashboard/profile"          replace /> },
  { path: '/service-centers',              element: <Navigate to="/dashboard/service-centers"  replace /> },
  { path: '/service-centers/settings',      element: <Navigate to="/dashboard/profile" replace /> },
  { path: '/service-centers/mine/settings', element: <Navigate to="/dashboard/profile" replace /> },
  { path: '/service-center/settings',      element: <Navigate to="/dashboard/profile" replace /> },
  { path: '/mine/settings',                element: <Navigate to="/dashboard/profile" replace /> },
  { path: '/settings',                     element: <Navigate to="/dashboard/profile" replace /> },
  { path: '/emergency',                    element: <Navigate to="/dashboard/emergency"        replace /> },
  { path: '/emergency-dispatch',           element: <Navigate to="/dashboard/emergency"        replace /> },
  { path: '/payments',                     element: <Navigate to="/dashboard/payments"         replace /> },
  { path: '/revenue',                      element: <Navigate to="/dashboard/revenue"          replace /> },
  { path: '/maintenance/:id',      element: <MaintenanceRedirect />                              },
  { path: '/maintenance/:id/edit', element: <MaintenanceRedirect edit={true} />                  },
  { path: '*',                    element: <ErrorPage />                                          },
]);
