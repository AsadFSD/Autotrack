import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Bell, 
  Check, 
  CheckCheck, 
  Wrench, 
  Car, 
  AlertTriangle, 
  Calendar, 
  ShieldCheck, 
  Trash2, 
  ArrowRight,
  Info,
  Clock
} from 'lucide-react';
import { notificationAPI } from '../../notificationAPI';
import { vehiclesAPI } from '../../../vehicles/vehiclesAPI';
import { useSocket } from '../../../../hooks/useSocket';
import { useAuth } from '../../../../hooks/useAuth';
import {
  fetchUnreadCountStart,
  fetchUnreadCountSuccess,
  fetchUnreadCountFailure,
  markAsReadStart,
  markAsReadSuccess,
  markAsReadFailure,
  markAllAsReadStart,
  markAllAsReadSuccess,
  markAllAsReadFailure,
  deleteNotificationSuccess,
  addNotification
} from '../../notificationSlice';
import Loader from '../../../../components/common/Loader';

const NotificationBell = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { unreadCount, isLoading } = useSelector((state) => state.notifications);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [filter, setFilter] = useState('all'); 
  const [animatingNew, setAnimatingNew] = useState(false);
  const bellContainerRef = useRef(null);
  const consecutiveFailuresRef = useRef(0);
  const MAX_CONSECUTIVE_FAILURES = 3;
  const { socket } = useSocket();

  const fetchUnreadCount = useCallback(async () => {
    if (consecutiveFailuresRef.current >= MAX_CONSECUTIVE_FAILURES) {
      return;
    }
    dispatch(fetchUnreadCountStart());
    try {
      const data = await notificationAPI.getUnreadCount();
      let count = typeof data === 'number' ? data : (data?.count ?? data?.unreadCount ?? 0);
      
      try {
        const transfersData = await vehiclesAPI.getPendingTransfers();
        const pendingCount = transfersData?.transfers?.length || transfersData?.total || 0;
        count += pendingCount;
      } catch {
      }

      consecutiveFailuresRef.current = 0; 
      dispatch(fetchUnreadCountSuccess(Math.min(999, Math.max(0, count))));
    } catch {
      consecutiveFailuresRef.current += 1;
    }
  }, [dispatch]);

  const fetchRecentNotifications = useCallback(async () => {
    if (consecutiveFailuresRef.current >= MAX_CONSECUTIVE_FAILURES) {
      return;
    }
    try {
      const data = await notificationAPI.getAll({ limit: 10, sort: '-created_at' });
      const raw = Array.isArray(data) ? data : (data?.data || data?.notifications || data?.items || []);
      const normalized = (raw || []).map(n => ({
        ...n,
        read: Boolean(n.read_at || n.read || n.status === 'read')
      }));

      try {
        const transfersData = await vehiclesAPI.getPendingTransfers();
        const pendingItems = transfersData?.transfers || [];
        pendingItems.forEach(t => {
          const alreadyExists = normalized.some(n => 
            n.payload?.transfer_id === t.id || n.id === `transfer-notif-${t.id}`
          );
          if (!alreadyExists) {
            normalized.unshift({
              id: `transfer-notif-${t.id}`,
              type: 'transfer_alert',
              title: 'Pending Vehicle Transfer Awaiting Action',
              message: `${t.from_first_name || 'Owner'} (${t.from_email || 'Previous owner'}) initiated transfer of ${t.make || 'Vehicle'} ${t.model || ''} (${t.license_plate || t.vin}) to your account.`,
              read: false,
              created_at: t.created_at || new Date().toISOString(),
              payload: {
                transfer_id: t.id,
                vehicle_id: t.vehicle_id,
                action_url: '/dashboard/vehicles/transfer?tab=pending'
              }
            });
          }
        });
      } catch {
      }

      setRecentNotifications(normalized);
    } catch {
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    let mounted = true;
    (async () => {
      await fetchUnreadCount();
      await fetchRecentNotifications();
      if (!mounted) return;
    })();

    const interval = setInterval(() => {
      if (user && consecutiveFailuresRef.current < MAX_CONSECUTIVE_FAILURES) {
        fetchUnreadCount();
      }
    }, 45000);

    const handleRecheck = () => {
      consecutiveFailuresRef.current = 0;
      fetchUnreadCount();
    };
    window.addEventListener('focus', handleRecheck);
    window.addEventListener('online', handleRecheck);

    return () => {
      mounted = false;
      clearInterval(interval);
      window.removeEventListener('focus', handleRecheck);
      window.removeEventListener('online', handleRecheck);
    };
  }, [fetchUnreadCount, fetchRecentNotifications]);

  useEffect(() => {
    if (!socket) return;

    if (user?.id) {
      socket.emit('joinRoom', `user:${user.id}`);
      if (user.role) {
        socket.emit('joinRoom', `role:${user.role}`);
      }
    }

    const onConnect = () => {
      if (user?.id) {
        socket.emit('joinRoom', `user:${user.id}`);
        if (user.role) {
          socket.emit('joinRoom', `role:${user.role}`);
        }
      }
    };

    const handleIncomingNotification = (notification) => {
      if (!notification) return;
      const notifObj = typeof notification === 'string' ? {
        id: `notif-${Date.now()}`,
        title: 'System Notification',
        message: notification,
        created_at: new Date().toISOString(),
        read: false
      } : {
        id: notification.id || `notif-${Date.now()}`,
        title: notification.title || 'Notification',
        message: notification.message || notification.description || 'You have a new update',
        created_at: notification.created_at || new Date().toISOString(),
        read: false,
        ...notification
      };

      setRecentNotifications(prev => [notifObj, ...prev.filter(n => n.id !== notifObj.id)].slice(0, 15));
      dispatch(addNotification(notifObj));
      fetchUnreadCount();

      setAnimatingNew(true);
      setTimeout(() => setAnimatingNew(false), 2000);
    };

    const handleMaintenanceResponse = (data) => {
      const status = data?.schedule?.status || data?.status || 'updated';
      const center = data?.schedule?.service_center_name || data?.center_name || 'Workshop';
      const msg = `Your maintenance request was updated to ${String(status).toUpperCase()} by ${center}.`;
      handleIncomingNotification({
        id: `m-res-${Date.now()}`,
        type: 'maintenance_response',
        title: `Maintenance Update: ${String(status).toUpperCase()}`,
        message: msg,
        created_at: new Date().toISOString(),
        read: false,
        schedule_id: data?.schedule?.id || data?.id
      });
    };

    socket.on('connect', onConnect);
    socket.on('new_notification', handleIncomingNotification);
    socket.on('notification', handleIncomingNotification);
    socket.on('maintenance-update', handleMaintenanceResponse);
    socket.on('maintenance:updated', handleMaintenanceResponse);
    socket.on('maintenance_response', handleMaintenanceResponse);
    socket.on('service_center_response', handleMaintenanceResponse);

    return () => {
      socket.off('connect', onConnect);
      socket.off('new_notification', handleIncomingNotification);
      socket.off('notification', handleIncomingNotification);
      socket.off('maintenance-update', handleMaintenanceResponse);
      socket.off('maintenance:updated', handleMaintenanceResponse);
      socket.off('maintenance_response', handleMaintenanceResponse);
      socket.off('service_center_response', handleMaintenanceResponse);
    };
  }, [socket, user, fetchUnreadCount, dispatch]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (bellContainerRef.current && !bellContainerRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAsRead = async (id, e) => {
    if (e) e.stopPropagation();
    dispatch(markAsReadStart());
    try {
      await notificationAPI.markAsRead(id);
      dispatch(markAsReadSuccess(id));
      setRecentNotifications(prev =>
        prev.map(n => n.id === id ? { ...n, read: true, read_at: new Date().toISOString() } : n)
      );
      fetchUnreadCount();
    } catch (err) { if (err) undefined; }
  };

  const handleDeleteOne = async (id, e) => {
    if (e) e.stopPropagation();
    try {
      await notificationAPI.delete(id);
      dispatch(deleteNotificationSuccess(id));
      setRecentNotifications(prev => prev.filter(n => n.id !== id));
      fetchUnreadCount();
    } catch (err) { if (err) undefined; }
  };

  const handleMarkAllAsRead = async (e) => {
    if (e) e.stopPropagation();
    dispatch(markAllAsReadStart());
    try {
      await notificationAPI.markAllAsRead();
      dispatch(markAllAsReadSuccess());
      setRecentNotifications(prev => prev.map(n => ({ ...n, read: true, read_at: new Date().toISOString() })));
      fetchUnreadCount();
    } catch (err) { if (err) undefined; }
  };

  const handleClearAll = async (e) => {
    if (e) e.stopPropagation();
    try {
      await notificationAPI.deleteAll();
      setRecentNotifications([]);
      dispatch(fetchUnreadCountSuccess(0));
    } catch (err) {
      console.error('Failed to clear notifications:', err);
    }
  };

  const handleBellClick = (e) => {
    e.stopPropagation();
    setDropdownOpen(prev => !prev);
    if (!dropdownOpen) {
      fetchRecentNotifications();
    }
  };

  const handleNotificationClick = (notif) => {
    if (!notif.read) {
      handleMarkAsRead(notif.id);
    }
    setDropdownOpen(false);

    const payload = typeof notif.payload === 'string' ? (() => {
      try { return JSON.parse(notif.payload); } catch { return {}; }
    })() : (notif.payload || {});

    const type = notif.type || '';
    if (type.includes('maintenance') || payload.schedule_id || notif.schedule_id) {
      const sId = payload.schedule_id || notif.schedule_id;
      navigate(sId ? `/dashboard/maintenance/${sId}` : '/dashboard/maintenance');
    } else if (type.includes('vehicle') || type.includes('transfer') || notif.vehicle_id || payload.vehicle_id) {
      const vId = notif.vehicle_id || payload.vehicle_id;
      navigate(vId ? `/dashboard/vehicles/${vId}` : '/dashboard/vehicles');
    } else if (type.includes('service')) {
      const srvId = notif.service_id || payload.service_id;
      navigate(srvId ? `/dashboard/services/${srvId}` : '/dashboard/services');
    } else if (type.includes('governance') || type.includes('flag') || type.includes('trust')) {
      navigate('/dashboard/admin?tab=governance');
    } else {
      navigate('/dashboard/notifications');
    }
  };

  const formatTimestamp = (timestamp) => {
    if (!timestamp) return 'Just now';
    const date = new Date(timestamp);
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;
    return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });
  };

  const getNotificationIcon = (notif) => {
    const type = String(notif.type || '').toLowerCase();
    if (type.includes('maintenance') || type.includes('workshop')) {
      return <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 shrink-0"><Wrench className="w-3.5 h-3.5" /></div>;
    }
    if (type.includes('vehicle') || type.includes('transfer')) {
      return <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 shrink-0"><Car className="w-3.5 h-3.5" /></div>;
    }
    if (type.includes('alert') || type.includes('warning') || type.includes('governance')) {
      return <div className="p-1.5 rounded-lg bg-amber-50 text-amber-600 shrink-0"><AlertTriangle className="w-3.5 h-3.5" /></div>;
    }
    if (type.includes('schedule') || type.includes('booking')) {
      return <div className="p-1.5 rounded-lg bg-purple-50 text-purple-600 shrink-0"><Calendar className="w-3.5 h-3.5" /></div>;
    }
    if (type.includes('admin') || type.includes('trust')) {
      return <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 shrink-0"><ShieldCheck className="w-3.5 h-3.5" /></div>;
    }
    return <div className="p-1.5 rounded-lg bg-slate-100 text-slate-600 shrink-0"><Info className="w-3.5 h-3.5" /></div>;
  };

  const countDisplay = typeof unreadCount === 'number' ? unreadCount : 0;
  const filteredList = filter === 'unread' 
    ? recentNotifications.filter(n => !n.read) 
    : recentNotifications;

  return (
    <div className="relative inline-block" ref={bellContainerRef} style={{ zIndex: 60 }}>
      <button 
        type="button"
        id="navbar-notification-bell-btn"
        className={`relative p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-xl transition-all duration-200 cursor-pointer flex items-center justify-center ${
          animatingNew ? 'scale-110 text-blue-600 bg-blue-50' : ''
        }`}
        onClick={handleBellClick}
        aria-label="View notifications"
        title={countDisplay > 0 ? `${countDisplay} unread notification${countDisplay > 1 ? 's' : ''}` : 'Notifications'}
      >
        <Bell className={`w-5 h-5 transition-transform ${animatingNew ? 'animate-bounce text-blue-600' : ''}`} />
        {countDisplay > 0 && (
          <span 
            id="navbar-notification-badge"
            className="absolute -top-1 -right-1 bg-rose-600 text-white text-[10px] font-black px-1.5 min-w-[18px] h-[18px] rounded-full flex items-center justify-center border-2 border-white shadow-xs animate-in fade-in zoom-in duration-150"
          >
            {countDisplay > 99 ? '99+' : countDisplay}
          </span>
        )}
      </button>

      {dropdownOpen && (
        <div 
          id="navbar-notification-dropdown"
          className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200/90 rounded-2xl shadow-2xl overflow-hidden z-60 animate-in fade-in slide-in-from-top-2 duration-150 flex flex-col"
          style={{ maxHeight: '520px' }}
          onClick={(e) => e.stopPropagation()}
        >
          
          <div className="px-4 py-3.5 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-blue-400" />
              <h4 className="text-sm font-bold text-white tracking-tight m-0">Notifications</h4>
              {countDisplay > 0 && (
                <span className="bg-rose-500/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
                  {countDisplay} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              {countDisplay > 0 && (
                <button 
                  type="button"
                  id="notification-mark-all-read-btn"
                  className="text-xs text-blue-300 hover:text-white flex items-center gap-1 font-medium transition-colors cursor-pointer py-1 px-1.5 rounded-md hover:bg-slate-800"
                  onClick={handleMarkAllAsRead} 
                  title="Mark all as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Mark read</span>
                </button>
              )}
              {recentNotifications.length > 0 && (
                <button 
                  type="button"
                  id="notification-clear-all-btn"
                  className="text-xs text-rose-300 hover:text-rose-100 flex items-center gap-1 font-medium transition-colors cursor-pointer py-1 px-1.5 rounded-md hover:bg-slate-800"
                  onClick={handleClearAll} 
                  title="Clear all notifications"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>

          <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-xs">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  filter === 'all' 
                    ? 'bg-white text-blue-600 shadow-xs border border-slate-200' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                All ({recentNotifications.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('unread')}
                className={`px-2.5 py-1 rounded-lg font-semibold transition-all cursor-pointer ${
                  filter === 'unread' 
                    ? 'bg-white text-blue-600 shadow-xs border border-slate-200' 
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Unread ({recentNotifications.filter(n => !n.read).length})
              </button>
            </div>
            <span className="text-[11px] text-slate-400 flex items-center gap-1 font-medium">
              <Clock className="w-3 h-3" /> Live feed
            </span>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 flex-1 overscroll-contain" style={{ maxHeight: '340px' }}>
            {isLoading && recentNotifications.length === 0 ? (
              <div className="p-8 text-center">
                <Loader size="sm" />
              </div>
            ) : filteredList.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                <Bell className="w-8 h-8 text-slate-200 mx-auto mb-2.5 stroke-1" />
                <p className="font-semibold text-slate-700 m-0 text-sm">
                  {filter === 'unread' ? 'No unread notifications' : 'No notifications yet'}
                </p>
                <p className="text-slate-400 mt-1 text-[11px] m-0">
                  {filter === 'unread' 
                    ? 'You are all caught up!' 
                    : 'Service updates and schedule alerts will appear here.'}
                </p>
              </div>
            ) : (
              filteredList.map(notif => (
                <div 
                  key={notif.id} 
                  onClick={() => handleNotificationClick(notif)}
                  className={`p-3.5 flex items-start justify-between gap-3 transition-all cursor-pointer group ${
                    notif.read 
                      ? 'bg-white hover:bg-slate-50' 
                      : 'bg-blue-50/50 hover:bg-blue-50/80 border-l-2 border-blue-600'
                  }`}
                >
                  <div className="flex items-start gap-2.5 flex-1 min-w-0">
                    {getNotificationIcon(notif)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className={`text-xs truncate m-0 ${notif.read ? 'font-semibold text-slate-800' : 'font-bold text-slate-900'}`}>
                          {notif.title || 'Notification'}
                        </p>
                        {!notif.read && (
                          <span className="w-1.5 h-1.5 rounded-full bg-blue-600 shrink-0" />
                        )}
                      </div>
                      <p className="text-[11px] text-slate-600 mt-0.5 leading-snug break-words line-clamp-2 m-0">
                        {notif.message}
                      </p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-[10px] text-slate-400 font-medium">
                          {formatTimestamp(notif.created_at || notif.scheduled_at)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 transition-opacity shrink-0 ml-1">
                    {!notif.read && (
                      <button 
                        type="button"
                        className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-100/60 rounded-lg transition-colors cursor-pointer"
                        onClick={(e) => handleMarkAsRead(notif.id, e)}
                        title="Mark as read"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button 
                      type="button"
                      className="p-1.5 text-slate-300 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                      onClick={(e) => handleDeleteOne(notif.id, e)}
                      title="Delete notification"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="p-2.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-xs px-4">
            <Link 
              to="/dashboard/notifications" 
              className="font-bold text-blue-600 hover:text-blue-800 transition-colors inline-flex items-center gap-1.5 py-1"
              onClick={() => setDropdownOpen(false)}
            >
              <span>View Full Notification Center</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/dashboard/profile?tab=preferences"
              className="text-[11px] text-slate-500 hover:text-slate-800 transition-colors"
              onClick={() => setDropdownOpen(false)}
            >
              Email Alerts
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationBell;
