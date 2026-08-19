import React from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Car,
  ArrowRightLeft,
  Wrench,
  Calendar,
  CalendarCheck,
  CalendarDays,
  MapPin,
  ShieldCheck,
  Bell,
  SlidersHorizontal,
  LogOut,
  X,
  Building2,
  FileText,
  User,
  PlusCircle
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useDispatch, useSelector } from 'react-redux';
import { logout as logoutAction } from '../../features/auth/authSlice';
import { authAPI } from '../../features/auth/authAPI';
import { getFullName, getAvatarChar } from '../../utils/nameUtils';

export default function Sidebar({ open, onClose }) {
  const { user } = useAuth();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const unreadCount = useSelector((state) => state.notifications?.unreadCount || 0);

  const rawRole = String(user?.role || '').toLowerCase();
  const isAdmin = rawRole === 'admin';
  const isService = rawRole === 'service' || rawRole === 'service_center';
  const isOwner = rawRole === 'owner' || (!isAdmin && !isService);

  const handleLogout = async () => {
    try { 
      await authAPI.logout(); 
    } catch { 
      /* ignore */ 
    }
    dispatch(logoutAction());
    navigate('/');
    onClose?.();
  };

  const getNavSections = () => {
    if (isAdmin) {
      return [
        {
          title: 'Admin Control Center',
          items: [
            { 
              to: '/dashboard/admin?tab=stats', 
              label: 'Overview & Stats', 
              icon: LayoutDashboard, 
              show: true,
              exact: true 
            },
            { 
              to: '/dashboard/admin?tab=governance', 
              label: 'Governance & Flags', 
              icon: ShieldCheck, 
              show: true,
              badge: 'Mod'
            },
            { 
              to: '/dashboard/admin?tab=users', 
              label: 'User Management', 
              icon: User, 
              show: true 
            },
            { 
              to: '/dashboard/admin?tab=serviceCenters', 
              label: 'Service Centers', 
              icon: Building2, 
              show: true 
            },
            { 
              to: '/dashboard/admin?tab=audit', 
              label: 'System Audit Logs', 
              icon: FileText, 
              show: true 
            },
          ]
        },
        {
          title: 'Operations Database',
          items: [
            { 
              to: '/dashboard/vehicles', 
              label: 'Vehicle Registry', 
              icon: Car, 
              show: true 
            },
            { 
              to: '/dashboard/services', 
              label: 'All Service Records', 
              icon: FileText, 
              show: true 
            },
            { 
              to: '/dashboard/maintenance', 
              label: 'Maintenance Schedules', 
              icon: Calendar, 
              show: true 
            },
            { 
              to: '/dashboard/notifications', 
              label: 'System Notifications', 
              icon: Bell, 
              show: true,
              badgeCount: unreadCount > 0 ? unreadCount : null
            },
            { 
              to: '/dashboard/email-preferences', 
              label: 'Email Preferences', 
              icon: SlidersHorizontal, 
              show: true 
            },
          ]
        }
      ];
    }

    if (isService) {
      return [
        {
          title: 'Workshop Operations',
          items: [
            { 
              to: '/dashboard', 
              label: 'Workshop Hub', 
              icon: LayoutDashboard, 
              show: true,
              exact: true 
            },
            { 
              to: '/dashboard/maintenance/assigned', 
              label: 'Incoming Appointments', 
              icon: CalendarCheck, 
              show: true,
              badge: 'Live'
            },
            { 
              to: '/dashboard/maintenance/calendar', 
              label: 'Booking Calendar', 
              icon: CalendarDays, 
              show: true 
            },
            { 
              to: '/dashboard/services/new', 
              label: 'Log Service Record', 
              icon: PlusCircle, 
              show: true 
            },
            { 
              to: '/dashboard/services', 
              label: 'Service Records & Invoices', 
              icon: FileText, 
              show: true 
            },
          ]
        },
        {
          title: 'Facility & Fleet',
          items: [
            { 
              to: '/dashboard/vehicles', 
              label: 'Customer Vehicle Lookup', 
              icon: Car, 
              show: true 
            },
            { 
              to: '/dashboard/service-centers/settings', 
              label: 'Workshop Settings', 
              icon: Building2, 
              show: true 
            },
            { 
              to: '/dashboard/notifications', 
              label: 'Notifications', 
              icon: Bell, 
              show: true,
              badgeCount: unreadCount > 0 ? unreadCount : null
            },
            { 
              to: '/dashboard/email-preferences', 
              label: 'Email Preferences', 
              icon: SlidersHorizontal, 
              show: true 
            },
          ]
        }
      ];
    }

    // Default: Owner
    return [
      {
        title: 'Garage & Fleet',
        items: [
          { 
            to: '/dashboard', 
            label: 'Garage Overview', 
            icon: LayoutDashboard, 
            show: true,
            exact: true 
          },
          { 
            to: '/dashboard/vehicles', 
            label: 'My Vehicles', 
            icon: Car, 
            show: true 
          },
          { 
            to: '/dashboard/vehicles/transfer', 
            label: 'Ownership Transfers', 
            icon: ArrowRightLeft, 
            show: true 
          },
        ]
      },
      {
        title: 'Services & Care',
        items: [
          { 
            to: '/dashboard/maintenance', 
            label: 'Maintenance Schedules', 
            icon: Calendar, 
            show: true 
          },
          { 
            to: '/dashboard/maintenance/calendar', 
            label: 'Booking Calendar', 
            icon: CalendarDays, 
            show: true 
          },
          { 
            to: '/dashboard/services', 
            label: 'Service Logbook', 
            icon: FileText, 
            show: true 
          },
          { 
            to: '/dashboard/service-centers', 
            label: 'Nearby Workshops', 
            icon: MapPin, 
            show: true 
          },
        ]
      },
      {
        title: 'Account & Alerts',
        items: [
          { 
            to: '/dashboard/notifications', 
            label: 'Notifications', 
            icon: Bell, 
            show: true,
            badgeCount: unreadCount > 0 ? unreadCount : null
          },
          { 
            to: '/dashboard/email-preferences', 
            label: 'Email Preferences', 
            icon: SlidersHorizontal, 
            show: true 
          },
        ]
      }
    ];
  };

  const navSections = getNavSections();

  const getRoleLabel = () => {
    if (isAdmin) return 'System Administrator';
    if (isService) return 'Service Center Staff';
    return 'Vehicle Owner';
  };

  const getRoleBadgeStyle = () => {
    if (isAdmin) return 'bg-purple-100 text-purple-700 border-purple-200';
    if (isService) return 'bg-emerald-100 text-emerald-700 border-emerald-200';
    return 'bg-blue-100 text-blue-700 border-blue-200';
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 select-none">
      
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-slate-200/80">
        <NavLink 
          to="/dashboard" 
          onClick={onClose}
          className="flex items-center gap-2.5 group"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white shadow-xs group-hover:bg-blue-700 transition-colors">
            <Wrench className="w-4 h-4" />
          </div>
          <div className="flex items-center gap-0.5">
            <span className="text-base font-extrabold tracking-tight text-slate-900">Auto</span>
            <span className="text-base font-extrabold tracking-tight text-blue-600">Track</span>
          </div>
        </NavLink>

        {open && (
          <button 
            type="button"
            onClick={onClose} 
            className="md:hidden p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
            aria-label="Close sidebar"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* User Profile Mini Banner */}
      {user && (
        <div className="p-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xs shrink-0">
              {getAvatarChar(user)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 truncate">
                {getFullName(user) || user.name || 'User'}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center px-1.5 py-0.2 rounded-md text-[10px] font-semibold border ${getRoleBadgeStyle()}`}>
                  {getRoleLabel()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Links (Scrollable) */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section, idx) => {
          const visibleItems = section.items.filter(item => item.show);
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="space-y-1">
              <div className="px-3 pb-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                {section.title}
              </div>

              {visibleItems.map((item) => {
                const Icon = item.icon;
                const isExact = item.exact;

                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={isExact}
                    onClick={onClose}
                    className={({ isActive }) => {
                      return `flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200/80 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`;
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge && (
                      <span className="px-1.5 py-0.5 text-[10px] font-bold bg-blue-100 text-blue-800 rounded-md">
                        {item.badge}
                      </span>
                    )}

                    {item.badgeCount != null && (
                      <span className="px-1.5 py-0.2 text-[10px] font-bold bg-red-600 text-white rounded-full min-w-[18px] text-center">
                        {item.badgeCount}
                      </span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          );
        })}
      </div>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-slate-200 bg-white space-y-1">
        <NavLink
          to="/dashboard/profile"
          onClick={onClose}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <User className="w-4 h-4 text-slate-400" />
          <span>My Profile</span>
        </NavLink>

        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-colors cursor-pointer text-left"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out</span>
        </button>
      </div>

    </div>
  );

  return (
    <>
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden md:block w-64 shrink-0 h-screen sticky top-0 z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-out Drawer Overlay */}
      {open && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          {/* Backdrop */}
          <div 
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs transition-opacity animate-fadeIn" 
            onClick={onClose} 
          />

          {/* Drawer content */}
          <div className="relative w-72 max-w-[80vw] h-full shadow-2xl z-10 animate-fadeUp">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
