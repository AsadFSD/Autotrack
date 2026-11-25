import { useSelector, useDispatch } from 'react-redux';
import { logout } from '../features/auth/authSlice';

export const useAuth = () => {
  const dispatch = useDispatch();
  const { user, isLoading, error } = useSelector((state) => state.auth);

  const handleLogout = () => {
    dispatch(logout());
  };

  return {
    user,
    isLoading,
    error,
    isAuthenticated: !!user, 
    logout: handleLogout,
  };
};