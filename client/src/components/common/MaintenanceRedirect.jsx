import React from 'react';
import { Navigate, useParams } from 'react-router-dom';

export default function MaintenanceRedirect({ edit = false }) {
  const { id } = useParams();
  if (!id) return <Navigate to="/dashboard/maintenance" replace />;
  if (edit) return <Navigate to={`/dashboard/maintenance/${id}/edit`} replace />;
  return <Navigate to={`/dashboard/maintenance/${id}`} replace />;
}
