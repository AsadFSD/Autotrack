import React from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import LandingPage from '../../features/landing/LandingPage';
import Loader from '../common/Loader';

const HomeOrRedirect = () => {
  const { isAuthenticated, user, isLoading } = useAuth();

  if (isLoading) return <Loader fullScreen />;

  if (!isAuthenticated) {
    return <LandingPage />;
  }

  const role = String(user?.role || '').toUpperCase();
  if (role === 'ADMIN')                      return <Navigate to="/dashboard/admin"    replace />;
  if (role === 'SERVICE_CENTER') return <Navigate to="/dashboard" replace />;
  return <Navigate to="/dashboard" replace />;
};

export default HomeOrRedirect;
