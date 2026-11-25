import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import {
  fetchNotifications,
  markRead,
  markAllAsRead,
  deleteNotification,
  fetchUnreadCount
} from '../notificationSlice';
import { notificationAPI } from '../notificationAPI';
import {
  Bell,
  Check,
  CheckCheck,
  Trash2,
  Search,
  Filter,
  Wrench,
  Car,
  AlertTriangle,
  Calendar,
  ShieldCheck,
  Info,
  ExternalLink,
  ArrowRight,
  RefreshCw,
  Mail,
  CreditCard,
  Siren
} from 'lucide-react';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';

export default function Notifications() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { list = [], loading, unreadCount } = useSelector(state => state.notifications);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    dispatch(fetchNotifications());
    dispatch(fetchUnreadCount());
  }, [dispatch]);

  const handleRefresh = () => {
    dispatch(fetchNotifications());
    dispatch(fetchUnreadCount());
  };

  const handleMarkRead = (id) => {
    dispatch(markRead([id]));
  };

  const handleMarkAllRead = () => {
    dispatch(markAllAsRead());
  };

  const handleDelete = (id) => {
    dispatch(deleteNotification(id));
  };

  const handleClearAll = async () => {
    if (!window.confirm('Are you sure you want to clear all notifications?')) return;
    setActionLoading(true);
    try {
      await notificationAPI.deleteAll();
      dispatch(fetchNotifications());
      dispatch(fetchUnreadCount());
    } catch (err) {
      console.error('Failed to clear notifications:', err);
    } finally {
      setActionLoading(false);
    }
  };

  const formatFullDate = (timestamp) => {
    if (!timestamp) return 'Recent';
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatRelativeTime = (timestamp) => {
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
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const getCategoryInfo = (notif) => {
    const type = String(notif.type || '').toLowerCase();
    if (type.includes('maintenance') || type.includes('workshop')) {
      return {
        category: 'maintenance',
        label: 'Maintenance',
        color: 'bg-blue-50 text-blue-700 border-blue-200',
        icon: <Wrench className="w-4 h-4 text-blue-600" />
      };
    }
    if (type.includes('vehicle') || type.includes('transfer')) {
      return {
        category: 'vehicles',
        label: 'Vehicle',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <Car className="w-4 h-4 text-emerald-600" />
      };
    }
    if (type.includes('alert') || type.includes('warning') || type.includes('governance')) {
      return {
        category: 'system',
        label: 'System Alert',
        color: 'bg-amber-50 text-amber-700 border-amber-200',
        icon: <AlertTriangle className="w-4 h-4 text-amber-600" />
      };
    }
    if (type.includes('schedule') || type.includes('booking')) {
      return {
        category: 'maintenance',
        label: 'Booking',
        color: 'bg-purple-50 text-purple-700 border-purple-200',
        icon: <Calendar className="w-4 h-4 text-purple-600" />
      };
    }
    if (type.includes('payment')) {
      return {
        category: 'payment',
        label: 'Payment',
        color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        icon: <CreditCard className="w-4 h-4 text-emerald-600" />
      };
    }
    if (type.includes('emergency') || type.includes('dispatch')) {
      return {
        category: 'emergency',
        label: 'Emergency Roadside',
        color: 'bg-rose-50 text-rose-700 border-rose-200',
        icon: <Siren className="w-4 h-4 text-rose-600" />
      };
    }
    if (type.includes('admin') || type.includes('trust')) {
      return {
        category: 'system',
        label: 'Security & Trust',
        color: 'bg-indigo-50 text-indigo-700 border-indigo-200',
        icon: <ShieldCheck className="w-4 h-4 text-indigo-600" />
      };
    }
    return {
      category: 'general',
      label: 'Notification',
      color: 'bg-slate-100 text-slate-700 border-slate-200',
      icon: <Info className="w-4 h-4 text-slate-600" />
    };
  };

  const handleActionNavigate = (notif) => {
    if (!notif.read) {
      handleMarkRead(notif.id);
    }
    const payload = typeof notif.payload === 'string' ? (() => {
      try { return JSON.parse(notif.payload); } catch { return {}; }
    })() : (notif.payload || {});

    const type = notif.type || '';
    if (type.includes('payment')) {
      navigate('/dashboard/payments');
    } else if (type.includes('emergency') || type.includes('dispatch')) {
      const dispatchId = payload?.data?.dispatch_id || payload?.dispatch_id;
      navigate(dispatchId ? `/dashboard/emergency?dispatch_id=${dispatchId}` : '/dashboard/emergency');
    } else if (type.includes('maintenance') || payload.schedule_id || notif.schedule_id) {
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
    }
  };

  const filteredNotifications = useMemo(() => {
    return list.filter(n => {

      if (activeFilter === 'unread' && n.read) return false;
      const catInfo = getCategoryInfo(n);
      if (activeFilter === 'maintenance' && catInfo.category !== 'maintenance') return false;
      if (activeFilter === 'vehicles' && catInfo.category !== 'vehicles') return false;
      if (activeFilter === 'system' && catInfo.category !== 'system') return false;

      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const titleMatch = (n.title || '').toLowerCase().includes(q);
        const msgMatch = (n.message || '').toLowerCase().includes(q);
        const typeMatch = (n.type || '').toLowerCase().includes(q);
        return titleMatch || msgMatch || typeMatch;
      }
      return true;
    });
  }, [list, activeFilter, searchTerm]);

  const totalCount = list.length;
  const unreadTotal = list.filter(n => !n.read).length;
  const readTotal = totalCount - unreadTotal;

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight m-0">Notification Center</h1>
              <p className="text-xs text-slate-500 mt-0.5 m-0">
                Live alerts for service bookings, maintenance reminders, vehicle ownership transfers, and system governance.
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            className="flex items-center gap-1.5 text-xs text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>

          {unreadTotal > 0 && (
            <Button
              variant="primary"
              size="sm"
              onClick={handleMarkAllRead}
              className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
            >
              <CheckCheck className="w-3.5 h-3.5" />
              <span>Mark All Read</span>
            </Button>
          )}

          {totalCount > 0 && (
            <Button
              variant="danger"
              size="sm"
              onClick={handleClearAll}
              disabled={actionLoading}
              className="flex items-center gap-1.5 text-xs"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear All</span>
            </Button>
          )}

          <Link
            to="/dashboard/profile?tab=preferences"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-slate-100 hover:bg-slate-200/80 rounded-xl transition-colors"
          >
            <Mail className="w-3.5 h-3.5" />
            <span>Email Preferences</span>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 m-0">Total Notifications</p>
            <p className="text-xl font-extrabold text-slate-900 mt-1 m-0">{totalCount}</p>
          </div>
          <div className="p-2 rounded-lg bg-slate-100 text-slate-700">
            <Bell className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 m-0">Unread Action Items</p>
            <p className="text-xl font-extrabold text-blue-600 mt-1 m-0">{unreadTotal}</p>
          </div>
          <div className="p-2 rounded-lg bg-blue-50 text-blue-600">
            <Info className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-slate-500 m-0">Completed & Read</p>
            <p className="text-xl font-extrabold text-emerald-600 mt-1 m-0">{readTotal}</p>
          </div>
          <div className="p-2 rounded-lg bg-emerald-50 text-emerald-600">
            <Check className="w-5 h-5" />
          </div>
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row gap-3 items-center justify-between">

        <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-1 md:pb-0">
          {[
            { id: 'all', label: 'All', count: totalCount },
            { id: 'unread', label: 'Unread', count: unreadTotal },
            { id: 'maintenance', label: 'Maintenance & Bookings' },
            { id: 'vehicles', label: 'Vehicles & Transfers' },
            { id: 'system', label: 'System & Security' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${activeFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
                }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && tab.count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-extrabold ${activeFilter === tab.id ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64 shrink-0">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notifications..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        {loading && list.length === 0 ? (
          <div className="p-12 text-center">
            <Loader size="md" />
            <p className="text-xs text-slate-500 mt-2 font-medium">Syncing notification stream...</p>
          </div>
        ) : filteredNotifications.length === 0 ? (
          <div className="p-12 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mx-auto mb-3">
              <Bell className="w-6 h-6 stroke-1" />
            </div>
            <h3 className="text-sm font-bold text-slate-800 m-0">No notifications found</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              {searchTerm
                ? `No notifications matched "${searchTerm}". Try a different keyword.`
                : activeFilter === 'unread'
                  ? 'You have reviewed all current notifications.'
                  : 'You have no alerts at this time.'}
            </p>
            {searchTerm && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setSearchTerm('')}
                className="mt-3 text-xs"
              >
                Clear Search Filter
              </Button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredNotifications.map((notif) => {
              const catInfo = getCategoryInfo(notif);
              const isUnread = !notif.read;

              return (
                <div
                  key={notif.id}
                  className={`p-4 sm:p-5 flex flex-col sm:flex-row items-start justify-between gap-4 transition-colors ${isUnread ? 'bg-blue-50/40 hover:bg-blue-50/70' : 'bg-white hover:bg-slate-50'
                    }`}
                >

                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div className="p-2.5 rounded-xl bg-white border border-slate-200 shadow-2xs shrink-0 mt-0.5">
                      {catInfo.icon}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className={`text-sm tracking-tight m-0 ${isUnread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>
                          {notif.title || 'Notification'}
                        </h3>
                        <span className="text-xs font-semibold text-slate-500">
                          · {catInfo.label}
                        </span>
                        {isUnread && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                            New
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-600 mt-1 leading-relaxed break-words m-0">
                        {notif.message}
                      </p>

                      <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-400 font-medium flex-wrap">
                        <span>{formatRelativeTime(notif.created_at || notif.scheduled_at)}</span>
                        <span>•</span>
                        <span>{formatFullDate(notif.created_at || notif.scheduled_at)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">

                    {(notif.type || notif.payload) && (
                      <button
                        type="button"
                        onClick={() => handleActionNavigate(notif)}
                        className="px-3 py-1.5 text-xs font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100/80 rounded-xl transition-colors inline-flex items-center gap-1 cursor-pointer"
                        title="Open related record"
                      >
                        <span>View</span>
                        <ArrowRight className="w-3 h-3" />
                      </button>
                    )}

                    {isUnread ? (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(notif.id)}
                        className="p-2 text-slate-500 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                        title="Mark as read"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => handleDelete(notif.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-transparent hover:border-rose-200 transition-colors cursor-pointer"
                      title="Delete notification"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
