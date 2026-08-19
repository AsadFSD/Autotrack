import React, { useEffect, useState, useCallback } from 'react';
import { useSelector } from 'react-redux';
import { Link, useNavigate } from 'react-router-dom';
import {
  Car,
  Wrench,
  AlertTriangle,
  Bell,
  Calendar,
  Clock,
  MapPin,
  Star,
  Plus,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  PhoneCall,
  Activity,
  FileText,
  ChevronRight,
  ExternalLink,
  Zap,
  Sparkles,
  Droplet,
  Layers,
  ArrowRightLeft,
  Building2,
  CalendarCheck
} from 'lucide-react';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { maintenanceAPI } from '../../maintenance/maintenanceAPI';
import { notificationAPI } from '../../notifications/notificationAPI';
import { servicesAPI } from '../../services/servicesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import { useSocket } from '../../../hooks/useSocket';
import { useTheme } from '../../../hooks/useTheme';
import { getFullName } from '../../../utils/nameUtils';
import Card from '../../../components/common/Card';
import Loader from '../../../components/common/Loader';
import Button from '../../../components/common/Button';
import MaintenanceSchedulingModal from '../../../components/maintenance/MaintenanceSchedulingModal';

export default function Dashboard() {
  const { user } = useSelector(s => s.auth);
  const navigate = useNavigate();
  const { selectedCustomer } = useSelectedCustomer();
  const { socket } = useSocket();
  useTheme();

  const rawRole = String(user?.role || '').toLowerCase();
  const isAdmin = rawRole === 'admin';
  const isService = rawRole === 'service' || rawRole === 'service_center';
  const isOwner = rawRole === 'owner' || (!isAdmin && !isService);

  // Redirect admin users to admin dashboard
  useEffect(() => {
    if (isAdmin) {
      navigate('/dashboard/admin?tab=stats', { replace: true });
    }
  }, [isAdmin, navigate]);

  const [loading, setLoading] = useState(true);
  const [vehiclesList, setVehiclesList] = useState([]);
  const [schedulesList, setSchedulesList] = useState([]);
  const [servicesList, setServicesList] = useState([]);
  const [serviceCenters, setServiceCenters] = useState([]);
  const [recentNotifs, setRecentNotifs] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  // Counter-offer scheduling modal state
  const [activeModalVehicle, setActiveModalVehicle] = useState(null);
  const [schedulingModalOpen, setSchedulingModalOpen] = useState(false);

  // Stats
  const [stats, setStats] = useState({
    totalVehicles: 0,
    upcomingMaintenance: 0,
    overdueMaintenance: 0,
    recentServices: 0,
    unreadNotifications: 0
  });

  // Fetch dashboard dynamic data
  const fetchStats = useCallback(async () => {
    try {
      const params = selectedCustomer ? { owner_id: selectedCustomer.id } : {};
      const [vData, mData, nData, cData, notifData] = await Promise.all([
        vehiclesAPI.getAll(params).catch(() => ({ vehicles: [] })),
        maintenanceAPI.getAll(params).catch(() => ({ schedules: [] })),
        notificationAPI.getUnreadCount().catch(() => ({ count: 0 })),
        serviceCentersAPI.getAll({ limit: 4 }).catch(() => ({ service_centers: [] })),
        notificationAPI.getAll({ limit: 5 }).catch(() => ({ notifications: [] }))
      ]);

      const vehicles = Array.isArray(vData?.vehicles) ? vData.vehicles : (Array.isArray(vData) ? vData : []);
      const schedules = Array.isArray(mData?.schedules) ? mData.schedules : (Array.isArray(mData) ? mData : []);
      const centers = Array.isArray(cData?.service_centers) ? cData.service_centers : (Array.isArray(cData?.centers) ? cData.centers : (Array.isArray(cData) ? cData : []));
      const notifs = Array.isArray(notifData?.notifications) ? notifData.notifications : (Array.isArray(notifData?.items) ? notifData.items : (Array.isArray(notifData) ? notifData : []));

      const today = new Date();
      const overdue = schedules.filter(s => s.next_due_date && new Date(s.next_due_date) < today);
      const upcoming = schedules.filter(s => s.next_due_date && new Date(s.next_due_date) >= today);

      let services = [];
      try {
        const sd = await servicesAPI.getAll({ limit: 5 });
        services = Array.isArray(sd?.records) ? sd.records : (Array.isArray(sd?.services) ? sd.services : (Array.isArray(sd) ? sd : []));
      } catch {
        /* services optional */
      }

      setVehiclesList(vehicles);
      setSchedulesList(schedules);
      setServicesList(services);
      setServiceCenters(centers);
      setRecentNotifs(notifs);

      if (vehicles.length > 0) {
        setSelectedVehicle(prev => prev ? (vehicles.find(v => v.id === prev.id) || vehicles[0]) : vehicles[0]);
      } else {
        setSelectedVehicle(null);
      }

      setStats({
        totalVehicles: vehicles.length,
        upcomingMaintenance: upcoming.length,
        overdueMaintenance: overdue.length,
        recentServices: services.length,
        unreadNotifications: nData?.count || 0
      });
    } catch (err) {
      console.error('Error fetching dashboard data:', err);
    }
  }, [selectedCustomer]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await fetchStats();
      if (mounted) setLoading(false);
    })();
    return () => { mounted = false; };
  }, [fetchStats]);

  useEffect(() => {
    if (!socket || !user) return;

    if (isService || isAdmin) {
      socket.emit('join-admin');
    } else {
      socket.emit('join-user', user.id);
    }

    const handleVehicleCreated = () => fetchStats();
    const handleVehicleTransferred = () => fetchStats();
    const handleMaintenanceUpdated = () => fetchStats();
    const handleNotification = () => fetchStats();

    socket.on('vehicle:created', handleVehicleCreated);
    socket.on('vehicle:transferred', handleVehicleTransferred);
    socket.on('maintenance:updated', handleMaintenanceUpdated);
    socket.on('maintenance:created', handleMaintenanceUpdated);
    socket.on('maintenance_response', handleMaintenanceUpdated);
    socket.on('service_center_response', handleMaintenanceUpdated);
    socket.on('new_notification', handleNotification);
    socket.on('notification', handleNotification);

    return () => {
      socket.off('vehicle:created', handleVehicleCreated);
      socket.off('vehicle:transferred', handleVehicleTransferred);
      socket.off('maintenance:updated', handleMaintenanceUpdated);
      socket.off('maintenance:created', handleMaintenanceUpdated);
      socket.off('maintenance_response', handleMaintenanceUpdated);
      socket.off('service_center_response', handleMaintenanceUpdated);
      socket.off('new_notification', handleNotification);
      socket.off('notification', handleNotification);
    };
  }, [socket, user, isService, isAdmin, fetchStats]);

  const handleOpenScheduleModal = (veh) => {
    const target = veh || selectedVehicle || (vehiclesList.length > 0 ? vehiclesList[0] : null);
    if (!target) {
      navigate('/dashboard/vehicles');
      return;
    }
    setActiveModalVehicle(target);
    setSchedulingModalOpen(true);
  };

  if (loading) return <Loader fullScreen />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10">
      
      {/* Top Banner / Welcome with Quick Actions */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 sm:p-8 border border-slate-800 shadow-sm relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-900/60 border border-blue-700/60 text-blue-300">
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span>{isService ? 'Workshop Operations Hub' : 'Vehicle Maintenance & Lifecycle System'}</span>
            </div>
            
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
              Welcome, {selectedCustomer?.name || getFullName(user) || user?.name || 'User'}
            </h1>
            
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl leading-relaxed">
              {isService 
                ? 'Manage assigned customer maintenance bookings, respond to slot requests, and log verified service invoices.'
                : 'Track vehicle maintenance intervals, request scheduled workshop appointments, and maintain verifiable service history.'
              }
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isService ? (
              <>
                <Link
                  to="/dashboard/maintenance/assigned"
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition-colors flex items-center gap-2"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>Incoming Appointments</span>
                </Link>
                <Link
                  to="/dashboard/services/new"
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Log Service Record</span>
                </Link>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => handleOpenScheduleModal()}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl shadow-xs transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Schedule Service</span>
                </button>

                <Link
                  to="/dashboard/vehicles"
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4 text-emerald-400" />
                  <span>Register Vehicle</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {isService ? 'Registered Fleet' : 'My Vehicles'}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.totalVehicles}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-lg">
              <Car className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">
            {isService ? 'Tracked in network' : 'Registered in garage'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Upcoming Schedules</p>
              <p className="text-2xl sm:text-3xl font-black text-blue-600 mt-1">{stats.upcomingMaintenance}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-cyan-50 text-cyan-600 flex items-center justify-center text-lg">
              <Clock className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Active maintenance tasks</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Overdue Tasks</p>
              <p className="text-2xl sm:text-3xl font-black text-amber-600 mt-1">{stats.overdueMaintenance}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-lg">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-amber-600 font-medium mt-2">
            {stats.overdueMaintenance > 0 ? 'Action required' : 'All intervals on track'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">Verified Records</p>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1">{stats.recentServices}</p>
            </div>
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-lg">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <p className="text-[11px] text-slate-400 mt-2">Completed service logs</p>
        </div>

      </div>

      {/* Main Content Split: Left (Vehicle Details & Records), Right (Workshops & Actions) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column (8 cols) */}
        <div className="lg:col-span-8 space-y-6">
          
          {/* Workshop Responses & Live Activity Feed (if any recent notifications or responses) */}
          {recentNotifs && recentNotifs.length > 0 && (
            <div className="bg-blue-50/70 border border-blue-200/80 rounded-2xl p-5 shadow-2xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600 animate-pulse" />
                  <h3 className="text-sm font-bold text-slate-900">
                    Workshop Responses & Live Alerts
                  </h3>
                </div>
                <Link to="/notifications" className="text-xs font-semibold text-blue-600 hover:text-blue-800">
                  View All ({recentNotifs.length})
                </Link>
              </div>

              <div className="space-y-2">
                {recentNotifs.slice(0, 3).map((notif) => {
                  const isAccepted = notif.title?.toLowerCase().includes('accept') || notif.message?.toLowerCase().includes('accept');
                  const isRejected = notif.title?.toLowerCase().includes('reject') || notif.message?.toLowerCase().includes('reject');
                  const isCounter = notif.title?.toLowerCase().includes('counter') || notif.message?.toLowerCase().includes('counter') || notif.title?.toLowerCase().includes('propos');

                  return (
                    <div 
                      key={notif.id}
                      className="p-3 bg-white border border-blue-100 rounded-xl flex items-start justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-start gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                          isAccepted ? 'bg-emerald-100 text-emerald-700' :
                          isRejected ? 'bg-rose-100 text-rose-700' :
                          isCounter ? 'bg-amber-100 text-amber-700' :
                          'bg-blue-100 text-blue-700'
                        }`}>
                          {isAccepted ? <CheckCircle2 className="w-4 h-4" /> :
                           isRejected ? <AlertTriangle className="w-4 h-4" /> :
                           isCounter ? <Clock className="w-4 h-4" /> :
                           <Bell className="w-4 h-4" />}
                        </div>
                        <div>
                          <p className="text-xs font-bold text-slate-900 leading-snug">
                            {notif.title || 'Service Center Update'}
                          </p>
                          <p className="text-[11px] text-slate-600 mt-0.5 leading-relaxed">
                            {notif.message}
                          </p>
                        </div>
                      </div>

                      <div className="shrink-0 text-right">
                        <span className="text-[10px] text-slate-400 block">
                          {notif.created_at ? new Date(notif.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Recent'}
                        </span>
                        {notif.maintenance_id && (
                          <Link 
                            to={`/dashboard/maintenance/${notif.maintenance_id}`}
                            className="mt-1 inline-block text-[10px] font-bold text-blue-600 hover:underline"
                          >
                            View Booking →
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Active Vehicle Status Card */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-slate-100 gap-3">
              <div>
                <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded uppercase tracking-wider">
                  Vehicle Registry
                </span>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                  Active Vehicle Summary
                </h3>
              </div>

              {vehiclesList.length > 0 && (
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-500">Selected:</span>
                  <select
                    value={selectedVehicle?.id || ''}
                    onChange={(e) => {
                      const v = vehiclesList.find(x => String(x.id) === e.target.value);
                      if (v) setSelectedVehicle(v);
                    }}
                    className="text-xs font-semibold bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500 cursor-pointer"
                  >
                    {vehiclesList.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.make} {v.model} ({v.registration_number || v.vin || 'No Plate'})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {vehiclesList.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  <Car className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">No Vehicles Registered</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                  Add your vehicle with a 17-character VIN to start tracking service intervals, mileage, and maintenance logs.
                </p>
                <Link to="/dashboard/vehicles">
                  <Button size="sm" variant="primary">
                    <Plus className="w-3.5 h-3.5 mr-1" />
                    Register New Vehicle
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="mt-5 space-y-5">
                
                {/* Active Vehicle Spec Banner */}
                <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <h4 className="text-base font-extrabold text-slate-900">
                        {selectedVehicle?.make} {selectedVehicle?.model} ({selectedVehicle?.year || 'N/A'})
                      </h4>
                      <span className="bg-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded uppercase">
                        {selectedVehicle?.registration_number || selectedVehicle?.vin || 'REGISTERED'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 flex items-center gap-3">
                      <span>VIN: <strong className="font-mono text-slate-700">{selectedVehicle?.vin || 'N/A'}</strong></span>
                      <span>•</span>
                      <span>Odometer: <strong className="text-slate-700">{selectedVehicle?.current_mileage ? `${Number(selectedVehicle.current_mileage).toLocaleString()} KM` : 'N/A'}</strong></span>
                      <span>•</span>
                      <span>Color: <strong className="text-slate-700">{selectedVehicle?.color || 'N/A'}</strong></span>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleOpenScheduleModal(selectedVehicle)}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Schedule Service</span>
                    </button>

                    <Link to={`/dashboard/vehicles`}>
                      <Button size="sm" variant="secondary">
                        View All
                      </Button>
                    </Link>
                  </div>
                </div>

                {/* Quick Vehicle Summary Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="border border-slate-100 rounded-xl p-3.5 bg-white">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>Vehicle Status</span>
                      <Activity className="w-3.5 h-3.5 text-blue-500" />
                    </div>
                    <div className="text-sm font-bold text-slate-900 capitalize">
                      {selectedVehicle?.status || 'Active'}
                    </div>
                    <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Verified Registration</div>
                  </div>

                  <div className="border border-slate-100 rounded-xl p-3.5 bg-white">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>Fuel / Engine Type</span>
                      <Droplet className="w-3.5 h-3.5 text-amber-500" />
                    </div>
                    <div className="text-sm font-bold text-slate-900 capitalize">
                      {selectedVehicle?.fuel_type || 'Petrol / Hybrid'}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">Standard Specification</div>
                  </div>

                  <div className="border border-slate-100 rounded-xl p-3.5 bg-white">
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>Ownership Verification</span>
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                    </div>
                    <div className="text-sm font-bold text-slate-900">Valid Record</div>
                    <div className="text-[11px] text-emerald-600 font-medium mt-0.5">Transferrable via VIN</div>
                  </div>
                </div>

              </div>
            )}
          </div>

          {/* Maintenance Schedules & Upcoming Tasks */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Maintenance Schedules & Reminders
                </h3>
                <p className="text-xs text-slate-500">
                  Intervals based on due dates, mileage increments, and workshop appointments
                </p>
              </div>

              <Link to="/dashboard/maintenance">
                <span className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                  <span>View All</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            </div>

            {schedulesList.length === 0 ? (
              <div className="bg-slate-50 rounded-xl p-5 text-center text-xs text-slate-500">
                <p>No maintenance schedules recorded yet.</p>
                <div className="mt-3">
                  <Link to="/dashboard/maintenance/new">
                    <Button size="sm" variant="secondary">Create Schedule</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {schedulesList.slice(0, 5).map((sch) => {
                  const isOverdue = sch.next_due_date && new Date(sch.next_due_date) < new Date();
                  const isPending = sch.status === 'pending' || sch.status === 'requested';
                  const isAccepted = sch.status === 'accepted' || sch.status === 'confirmed';

                  return (
                    <div
                      key={sch.id}
                      className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-slate-50 flex items-center justify-between gap-3 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                          isOverdue ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                        }`}>
                          <Wrench className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {sch.service_type || sch.task_name || sch.description || 'Periodic Service'}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            Due: {sch.next_due_date ? new Date(sch.next_due_date).toLocaleDateString() : (sch.due_date ? new Date(sch.due_date).toLocaleDateString() : 'Scheduled')}
                            {sch.interval_km ? ` • Every ${sch.interval_km.toLocaleString()} KM` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {isOverdue ? (
                          <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-2 py-0.5 rounded">
                            Overdue
                          </span>
                        ) : isAccepted ? (
                          <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                            Confirmed
                          </span>
                        ) : isPending ? (
                          <span className="text-[10px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                            Requested
                          </span>
                        ) : (
                          <span className="text-[10px] font-bold text-slate-700 bg-slate-200 px-2 py-0.5 rounded capitalize">
                            {sch.status || 'Active'}
                          </span>
                        )}

                        <Link
                          to={`/dashboard/maintenance/${sch.id}`}
                          className="px-2.5 py-1 text-[11px] bg-slate-900 hover:bg-blue-600 text-white font-medium rounded transition-colors"
                        >
                          Details
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Service Records Logbook */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Recent Service Records
                </h3>
                <p className="text-xs text-slate-500">
                  Verified maintenance history and service center invoices
                </p>
              </div>

              <Link to="/dashboard/services">
                <span className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1">
                  <span>Open Logbook</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            </div>

            {servicesList.length === 0 ? (
              <div className="bg-slate-50 rounded-xl p-5 text-center text-xs text-slate-500">
                <p>No completed service records logged yet.</p>
                <div className="mt-3">
                  <Link to="/dashboard/services/new">
                    <Button size="sm" variant="secondary">Log Service Record</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {servicesList.slice(0, 5).map((srv) => (
                  <div key={srv.id} className="py-3 flex items-center justify-between gap-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{srv.service_type || srv.description || 'General Service'}</p>
                      <p className="text-slate-500 text-[11px]">
                        Date: {srv.service_date ? new Date(srv.service_date).toLocaleDateString() : 'Recent'} 
                        {srv.mileage ? ` • Mileage: ${Number(srv.mileage).toLocaleString()} KM` : ''}
                      </p>
                    </div>

                    <div className="text-right">
                      <span className="font-bold text-slate-900 block">
                        {srv.cost ? `PKR ${Number(srv.cost).toLocaleString()}` : 'Recorded'}
                      </span>
                      <span className="text-[10px] text-emerald-600 font-semibold">Verified Entry</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right Column (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          
          {/* Quick Access Tools */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
              Navigation Shortcuts
            </h3>

            <div className="space-y-2">
              <Link
                to="/dashboard/service-centers"
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-200 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600">Workshop Locator</p>
                    <p className="text-[10px] text-slate-500">Find nearby service centers</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
              </Link>

              <Link
                to="/dashboard/vehicles/transfer"
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-200 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <ArrowRightLeft className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-600">Ownership Transfer</p>
                    <p className="text-[10px] text-slate-500">Secure digital transfers via VIN</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
              </Link>

              <Link
                to="/dashboard/services"
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-purple-50/60 hover:border-purple-200 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 group-hover:text-purple-600">Digital Logbook</p>
                    <p className="text-[10px] text-slate-500">Invoices & maintenance records</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600" />
              </Link>
            </div>
          </div>

          {/* Registered Service Centers Directory Widget (Dynamically Loaded) */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-bold text-slate-900">
                Registered Workshops
              </h3>
              <Link to="/dashboard/service-centers" className="text-[11px] font-semibold text-blue-600 hover:text-blue-700">
                View All
              </Link>
            </div>

            {serviceCenters.length === 0 ? (
              <div className="bg-slate-50 rounded-xl p-4 text-center text-xs text-slate-500">
                <p>No service centers loaded.</p>
                <Link to="/dashboard/service-centers" className="text-blue-600 font-semibold mt-1 inline-block">
                  Browse Service Center Directory
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {serviceCenters.map((hub) => {
                  const hid = hub.id || hub.service_center_id;
                  return (
                    <div key={hid} className="p-3 rounded-xl border border-slate-100 bg-slate-50/50 space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-[9px] font-bold text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                            {hub.city || 'Verified Hub'}
                          </span>
                          <h4 className="text-xs font-bold text-slate-900 mt-1 leading-snug truncate">
                            {hub.name || hub.center_name}
                          </h4>
                        </div>
                        {hub.rating != null && (
                          <div className="flex items-center gap-0.5 text-xs font-bold text-amber-700 bg-amber-50 px-1.5 py-0.5 rounded shrink-0">
                            <Star className="w-3 h-3 fill-amber-400 text-amber-500" />
                            <span>{hub.rating}</span>
                          </div>
                        )}
                      </div>

                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span className="truncate">{hub.address || hub.city || 'Address on file'}</span>
                      </p>

                      <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                        <span className="text-[10px] text-slate-600">
                          {hub.phone || hub.contact_number || 'Available'}
                        </span>
                        <Link
                          to={`/dashboard/maintenance/new?centerId=${hid}`}
                          className="px-2 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold rounded transition-colors"
                        >
                          Book Slot
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* System Info / Role Guidance */}
          <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider">
              <Building2 className="w-4 h-4" />
              <span>AutoTrack Architecture</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              AutoTrack securely tracks vehicle lifecycles, service records, and workshop counter-offers with VIN validation.
            </p>
          </div>

        </div>

      </div>

      {/* Dynamic Scheduling Modal with Counter-Offers */}
      {schedulingModalOpen && activeModalVehicle && (
        <MaintenanceSchedulingModal
          vehicleId={activeModalVehicle.id}
          vehicle={activeModalVehicle}
          onClose={() => setSchedulingModalOpen(false)}
          onScheduled={() => {
            fetchStats();
            setSchedulingModalOpen(false);
          }}
        />
      )}

    </div>
  );
}
