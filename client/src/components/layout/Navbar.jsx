import React, { useState, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Menu,
  X,
  Search,
  Car,
  Wrench,
  User,
  LogOut,
  ChevronDown,
  CheckCircle2,
  SlidersHorizontal,
  ShieldCheck,
  Building2,
  ExternalLink,
  Bell,
  Home
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useDispatch } from 'react-redux';
import { logout as logoutAction, loginSuccess } from '../../features/auth/authSlice';
import { authAPI } from '../../features/auth/authAPI';
import { usersAPI } from '../../features/users/usersAPI';
import NotificationBell from '../../features/notifications/components/notifications/NotificationBell';
import UserIdChip from '../common/UserIdChip';
import { useSelectedCustomer } from '../../contexts/CustomerContext';
import { getAvatarChar, getFullName } from '../../utils/nameUtils';

export default function Navbar({ onMenuToggle, menuOpen }) {
  const { user, isAuthenticated } = useAuth();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [dropOpen, setDropOpen] = useState(false);
  const dropRef = useRef(null);
  const { selectedCustomer, selectCustomer, clearCustomer } = useSelectedCustomer();
  const [searchHandle, setSearchHandle] = useState('');
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  const rawRole = String(user?.role || '').toLowerCase();
  const isPrivileged = ['admin', 'service_center'].includes(rawRole);
  const isAdmin = rawRole === 'admin';
  const isService = rawRole === 'service_center';

  useEffect(() => {
    if (!isAuthenticated) return;
    let mounted = true;
    authAPI.getProfile().then(res => {
      if (!mounted) return;
      const sv = res?.user;
      if (sv && JSON.stringify(sv) !== JSON.stringify(user)) {
        dispatch(loginSuccess({ user: sv }));
      }
    }).catch(() => null);
    return () => { mounted = false; };
  }, [isAuthenticated, dispatch, user]);

  useEffect(() => {
    const handler = (e) => {
      if (dropRef.current && !dropRef.current.contains(e.target)) {
        setDropOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleGlobalSearch = async (e) => {
    e.preventDefault();
    const query = searchHandle.trim().replace(/^@/, '');
    if (!query) return;
    setSearchLoading(true);
    setSearchError('');
    try {
      const userData = await usersAPI.getById(query);
      if (userData && userData.id) {
        selectCustomer(userData);
        setSearchHandle('');
      } else {
        setSearchError(`User @${query} not found`);
      }
    } catch (err) {
      setSearchError(`User @${query} not found`);
    } finally {
      setSearchLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await authAPI.logout();
    } catch (err) {
      console.error('Logout error:', err);
    }
    dispatch(logoutAction());
    clearCustomer();
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-slate-200 shadow-2xs">
      <div className="px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">

        <div className="flex items-center gap-3">
          {isAuthenticated && (
            <button
              type="button"
              onClick={onMenuToggle}
              className="md:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
              aria-label="Toggle navigation menu"
            >
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          )}

          <Link to="/dashboard" className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
              <Wrench className="w-3.5 h-3.5" />
            </div>
            <span className="font-extrabold text-sm sm:text-base tracking-tight text-slate-900">
              Auto<span className="text-blue-600">Track</span>
            </span>
          </Link>

          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 hover:text-blue-600 px-2 py-1 rounded-md hover:bg-slate-50 transition-colors"
            title="View public landing page"
          >
            <span>Landing</span>
          </Link>
        </div>

        {isPrivileged && (
          <div className="hidden sm:flex flex-1 max-w-md mx-2">
            <form onSubmit={handleGlobalSearch} className="w-full flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Lookup customer by @username..."
                  value={searchHandle}
                  onChange={(e) => setSearchHandle(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={searchLoading}
                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-xl transition-colors shrink-0 cursor-pointer"
              >
                {searchLoading ? 'Searching...' : 'Lookup'}
              </button>
              {selectedCustomer && (
                <button
                  type="button"
                  onClick={clearCustomer}
                  className="px-2.5 py-1.5 text-rose-600 hover:bg-rose-50 text-xs font-semibold rounded-xl transition-colors shrink-0"
                >
                  Clear Context
                </button>
              )}
            </form>
          </div>
        )}

        <div className="flex items-center gap-2 sm:gap-3">

          {selectedCustomer && (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span className="font-semibold">Active:</span>
              <span className="font-medium truncate max-w-[120px]">
                {selectedCustomer.username ? `@${selectedCustomer.username}` : (selectedCustomer.name || selectedCustomer.email)}
              </span>
            </div>
          )}

          {isAuthenticated ? (
            <>
              <NotificationBell />
              <UserIdChip user={user} />

              <div className="relative" ref={dropRef}>
                <button
                  type="button"
                  onClick={() => setDropOpen(!dropOpen)}
                  className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xs">
                    {getAvatarChar(user)}
                  </div>
                  <div className="hidden sm:block text-left">
                    <div className="text-xs font-bold text-slate-800 leading-none">
                      {getFullName(user) || user?.name || 'Account'}
                    </div>
                    <div className="text-[10px] text-slate-500 capitalize leading-tight mt-0.5">
                      {rawRole.replace('_', ' ')}
                    </div>
                  </div>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:block" />
                </button>

                {dropOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-white border border-slate-200 rounded-2xl shadow-xl py-2 z-50 animate-dropdown">

                    <div className="px-4 py-2 border-b border-slate-100 mb-1">
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {getFullName(user) || user?.name}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {user?.email}
                      </p>
                      <span className="inline-block mt-1 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-slate-100 text-slate-700">
                        {rawRole.replace('_', ' ')}
                      </span>
                    </div>

                    <Link
                      to="/dashboard/profile"
                      onClick={() => setDropOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                    >
                      <User className="w-4 h-4 text-slate-400" />
                      <span>{isService ? 'Workshop Profile & Settings' : 'Account Profile'}</span>
                    </Link>

                    <Link
                      to="/dashboard/notifications"
                      onClick={() => setDropOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                    >
                      <Bell className="w-4 h-4 text-slate-400" />
                      <span>Notification Center</span>
                    </Link>

                    {isAdmin && (
                      <Link
                        to="/dashboard/admin"
                        onClick={() => setDropOpen(false)}
                        className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-purple-700 hover:bg-purple-50 transition-colors"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        <span>Admin Console</span>
                      </Link>
                    )}

                    <Link
                      to="/"
                      onClick={() => setDropOpen(false)}
                      className="flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-blue-600 transition-colors"
                    >
                      <Home className="w-4 h-4 text-slate-400" />
                      <span>Landing Page</span>
                    </Link>

                    <div className="pt-1 mt-1 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setDropOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors text-left cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Sign Out</span>
                      </button>
                    </div>

                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/login"
                className="px-3 py-1.5 text-xs font-semibold text-slate-700 hover:text-blue-600 border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
              >
                Get Started
              </Link>
            </div>
          )}

        </div>

      </div>
    </header>
  );
}
