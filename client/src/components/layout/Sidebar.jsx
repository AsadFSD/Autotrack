import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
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
  PlusCircle,
  CreditCard,
  Siren,
  TrendingUp,
  LifeBuoy,
  Home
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
  const isService = rawRole === 'service_center';
  const isOwner = rawRole === 'owner' || (!isAdmin && !isService);

  const handleLogout = async () => {
    try { 
      await authAPI.logout(); 
    } catch (err) {
      console.error('Logout error:', err);
    }
    dispatch(logoutAction());
    navigate('/');
    onClose?.();
  };

  useEffect(() => {
    if (open) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const getNavSections = () => {
    if (isAdmin) {
      return [
        {
          title: 'Admin Dashboard',
          items: [
            { 
              to: '/dashboard/admin?tab=stats', 
              label: 'Dashboard', 
              icon: LayoutDashboard, 
              show: true,
              exact: true 
            },
            { 
              to: '/dashboard/admin?tab=users', 
              label: 'Users', 
              icon: User, 
              show: true 
            },
            { 
              to: '/dashboard/admin?tab=serviceCenters', 
              label: 'Workshops', 
              icon: Building2, 
              show: true 
            },
            { 
              to: '/dashboard/admin?tab=bookings', 
              label: 'Bookings', 
              icon: Calendar, 
              show: true 
            },
            { 
              to: '/dashboard/revenue', 
              label: 'Earnings', 
              icon: TrendingUp, 
              show: true,
            },
            { 
              to: '/dashboard/payments', 
              label: 'Payments', 
              icon: CreditCard, 
              show: true 
            },
            { 
              to: '/dashboard/emergency', 
              label: 'Emergency Requests', 
              icon: Siren, 
              show: true,
            },
            { 
              to: '/dashboard/admin?tab=governance', 
              label: 'Reports & Flags', 
              icon: ShieldCheck, 
              show: true,
            },
            { 
              to: '/dashboard/admin?tab=audit', 
              label: 'Activity History', 
              icon: FileText, 
              show: true 
            },
          ]
        },
        {
          title: 'System Records',
          items: [
            { 
              to: '/dashboard/vehicles', 
              label: 'Vehicles', 
              icon: Car, 
              show: true 
            },
            { 
              to: '/dashboard/services', 
              label: 'Service Records', 
              icon: FileText, 
              show: true 
            },
            { 
              to: '/dashboard/notifications', 
              label: 'Notifications', 
              icon: Bell, 
              show: true,
              badgeCount: unreadCount > 0 ? unreadCount : null
            },
          ]
        }
      ];
    }

    if (isService) {
      return [
        {
          title: 'Workshop Management',
          items: [
            { 
              to: '/dashboard', 
              label: 'Dashboard', 
              icon: LayoutDashboard, 
              show: true,
              exact: true 
            },
            { 
              to: '/dashboard/emergency', 
              label: 'Emergency Roadside Help', 
              icon: Siren, 
              show: true,
            },
            { 
              to: '/dashboard/maintenance', 
              label: 'Appointments & Calendar', 
              icon: CalendarDays, 
              show: true,
            },
            { 
              to: '/dashboard/payments', 
              label: 'Invoices & Payments', 
              icon: CreditCard, 
              show: true 
            },
            { 
              to: '/dashboard/vehicles', 
              label: 'Customer Vehicles & Registry', 
              icon: Car, 
              show: true 
            },
            { 
              to: '/dashboard/services', 
              label: 'Service Records & Logging', 
              icon: FileText, 
              show: true 
            },
          ]
        },
        {
          title: 'Shop Settings',
          items: [
            { 
              to: '/dashboard/profile', 
              label: 'Shop Profile & Operations', 
              icon: Building2, 
              show: true 
            },
            { 
              to: '/dashboard/revenue', 
              label: 'Earnings', 
              icon: TrendingUp, 
              show: true 
            },
            { 
              to: '/dashboard/notifications', 
              label: 'Notifications', 
              icon: Bell, 
              show: true, 
              badgeCount: unreadCount > 0 ? unreadCount : null
            },
          ]
        }
      ];
    }

    return [
      {
        title: 'Emergency Help',
        items: [
          { 
            to: '/dashboard/emergency', 
            label: 'Emergency Roadside Help', 
            icon: Siren, 
            show: true,
          },
        ]
      },
      {
        title: 'My Garage',
        items: [
          { 
            to: '/dashboard', 
            label: 'Dashboard', 
            icon: LayoutDashboard, 
            show: true,
            exact: true 
          },
          { 
            to: '/dashboard/vehicles', 
            label: 'My Cars', 
            icon: Car, 
            show: true 
          },
          { 
            to: '/dashboard/vehicles/transfer', 
            label: 'Transfer Car', 
            icon: ArrowRightLeft, 
            show: true 
          },
        ]
      },
      {
        title: 'Services & Repairs',
        items: [
          { 
            to: '/dashboard/maintenance', 
            label: 'Maintenance Reminders', 
            icon: Calendar, 
            show: true 
          },
          { 
            to: '/dashboard/services', 
            label: 'Service History', 
            icon: FileText, 
            show: true 
          },
          { 
            to: '/dashboard/service-centers', 
            label: 'Find Workshops', 
            icon: MapPin, 
            show: true 
          },
          { 
            to: '/dashboard/payments', 
            label: 'Bills & Receipts', 
            icon: CreditCard, 
            show: true 
          },
        ]
      },
      {
        title: 'Account & Settings',
        items: [
          { 
            to: '/dashboard/notifications', 
            label: 'Notifications', 
            icon: Bell, 
            show: true,
            badgeCount: unreadCount > 0 ? unreadCount : null
          },
          { 
            to: '/dashboard/profile?tab=preferences', 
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
      
      <div className="md:hidden h-16 flex items-center justify-between px-5 border-b border-slate-200/80">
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

        <button 
          type="button" 
          onClick={onClose} 
          className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          aria-label="Close sidebar"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {user && (
        <div className="p-4 border-b border-slate-200/80 bg-slate-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center shadow-sm shadow-blue-500/20 shrink-0">
              {getAvatarChar(user)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-slate-900 truncate">
                {getFullName(user) || user.name || 'User'}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5">
                <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold border shadow-2xs ${getRoleBadgeStyle()}`}>
                  {getRoleLabel()}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {navSections.map((section, idx) => {
          const visibleItems = section.items.filter(item => item.show);
          if (visibleItems.length === 0) return null;

          return (
            <div key={idx} className="space-y-1">
              <div className="px-3 pb-1.5 text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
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
                      return `flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                        isActive
                          ? 'bg-blue-50 text-blue-700 font-bold border border-blue-200/90 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                      }`;
                    }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge && (
                      <span className="px-2 py-0.5 text-[10px] font-extrabold bg-blue-600 text-white rounded-md shadow-2xs">
                        {item.badge}
                      </span>
                    )}

                    {item.badgeCount != null && (
                      <span className="px-2 py-0.5 text-[10px] font-extrabold bg-rose-500 text-white rounded-full min-w-[18px] text-center shadow-2xs">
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

      <div className="p-3 border-t border-slate-200 bg-white space-y-1">
        <NavLink
          to="/"
          onClick={onClose}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
        >
          <Home className="w-4 h-4 text-slate-400" />
          <span>Landing Page</span>
        </NavLink>

        {!isService && (
          <NavLink
            to="/dashboard/profile"
            onClick={onClose}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <User className="w-4 h-4 text-slate-400" />
            <span>My Profile</span>
          </NavLink>
        )}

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
      
      <aside className="hidden md:block w-64 shrink-0 h-[calc(100vh-4rem)] sticky top-16 z-20">
        {sidebarContent}
      </aside>

      {open && typeof document !== 'undefined' && createPortal(
        <div className="md:hidden fixed inset-0 z-[99999] flex" role="dialog" aria-modal="true">
          <div 
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs transition-opacity animate-fadeIn cursor-pointer" 
            onClick={onClose} 
            aria-hidden="true"
          />
          <div className="relative z-10 w-72 max-w-[85vw] h-full bg-white shadow-2xl animate-drawer flex flex-col">
            {sidebarContent}
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
