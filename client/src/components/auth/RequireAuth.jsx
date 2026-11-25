import React, { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { authAPI } from '../../features/auth/authAPI';
import { loginSuccess } from '../../features/auth/authSlice';
import Loader from '../common/Loader';

const RequireAuth = ({ children, allowedRoles }) => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const location = useLocation();

  const getCachedUser = () => {
    try {
      const storedUser = localStorage.getItem('auth:user');
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  };

  const cachedUser = getCachedUser();
  const effectiveUser = user || cachedUser;
  const [isChecking, setIsChecking] = useState(!effectiveUser);

  useEffect(() => {
    if (effectiveUser) {
      if (!user) {
        dispatch(loginSuccess({ user: effectiveUser }));
      }
      setIsChecking(false);
      return;
    }

    const timeoutId = window.setTimeout(() => {
      setIsChecking(false);
    }, 1000);

    let cancelled = false;

    authAPI.getProfile()
      .then((data) => {
        if (cancelled) return;
        const userData = data.user || data;
        if (userData) {
          dispatch(loginSuccess({ user: userData }));
        }
        setIsChecking(false);
      })
      .catch(() => {
        if (!cancelled) {
          setIsChecking(false);
        }
      })
      .finally(() => {
        if (!cancelled) {
          window.clearTimeout(timeoutId);
        }
      });

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [cachedUser, dispatch, user, effectiveUser]);

  if (isChecking) return <Loader fullScreen />;
  if (!effectiveUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (Array.isArray(allowedRoles) && allowedRoles.length > 0) {
    const roleNorm = String(effectiveUser.role || '').toLowerCase();
    const isAllowed = allowedRoles.some(r => String(r).toLowerCase() === roleNorm);

    if (!isAllowed) {
      return <Navigate to="/dashboard" replace />;
    }
  }

  return children;
};

export default RequireAuth;
