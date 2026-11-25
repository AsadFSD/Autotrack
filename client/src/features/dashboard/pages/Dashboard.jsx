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
  CalendarCheck,
  Siren,
  CreditCard,
  Search,
  User
} from 'lucide-react';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { maintenanceAPI } from '../../maintenance/maintenanceAPI';
import { notificationAPI } from '../../notifications/notificationAPI';
import { servicesAPI } from '../../services/servicesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { usersAPI } from '../../users/usersAPI';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import { useSocket } from '../../../hooks/useSocket';
import { getFullName } from '../../../utils/nameUtils';
import Loader from '../../../components/common/Loader';
import Button from '../../../components/common/Button';
import MaintenanceSchedulingModal from '../../../components/maintenance/MaintenanceSchedulingModal';
import { paymentsAPI } from '../../../services/paymentsAPI';
import PaymentModal from '../../../components/payment/PaymentModal';

export default function Dashboard() {
  const { user } = useSelector(s => s.auth);
  const navigate = useNavigate();
  const { selectedCustomer, selectCustomer, clearCustomer } = useSelectedCustomer();
  const { socket } = useSocket();

  const rawRole = String(user?.role || '').toLowerCase();
  const isAdmin = rawRole === 'admin';
  const isService = rawRole === 'service_center';
  const isOwner = rawRole === 'owner' || (!isAdmin && !isService);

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

  const [usernameInput, setUsernameInput] = useState('');
  const [searchedCustomer, setSearchedCustomer] = useState(null);
  const [customerSearchLoading, setCustomerSearchLoading] = useState(false);
  const [customerSearchError, setCustomerSearchError] = useState('');

  const activeCustomer = searchedCustomer || selectedCustomer;

  const [activeModalVehicle, setActiveModalVehicle] = useState(null);
  const [schedulingModalOpen, setSchedulingModalOpen] = useState(false);
  const [pendingTransfersCount, setPendingTransfersCount] = useState(0);

  const [pendingBills, setPendingBills] = useState([]);
  const [selectedBillToPay, setSelectedBillToPay] = useState(null);
  const [showBillPaymentModal, setShowBillPaymentModal] = useState(false);

  const [stats, setStats] = useState({
    totalVehicles: 0,
    upcomingMaintenance: 0,
    overdueMaintenance: 0,
    recentServices: 0,
    unreadNotifications: 0
  });

  const fetchStats = useCallback(async () => {
    try {
      const activeCust = searchedCustomer || selectedCustomer;
      const params = activeCust ? { owner_id: activeCust.id } : {};

      const centerParams = { limit: 12 };
      if (!isService && user?.city && user.city.trim()) {
        centerParams.city = user.city.trim();
      }

      const shouldFetchVehicles = isService ? !!activeCust : true;

      const [vData, mData, nData, cData, notifData, tData, bData] = await Promise.all([
        shouldFetchVehicles ? vehiclesAPI.getAll(params).catch(() => ({ vehicles: [] })) : Promise.resolve({ vehicles: [] }),
        maintenanceAPI.getAll(isService && !activeCust ? {} : params).catch(() => ({ schedules: [] })),
        notificationAPI.getUnreadCount().catch(() => ({ count: 0 })),
        serviceCentersAPI.getAll(centerParams).catch(() => ({ service_centers: [] })),
        notificationAPI.getAll({ limit: 5 }).catch(() => ({ notifications: [] })),
        vehiclesAPI.getPendingTransfers().catch(() => ({ total: 0, transfers: [] })),
        paymentsAPI.getPending().catch(() => ({ pending_bills: [] }))
      ]);

      const pCount = tData?.total != null ? tData.total : (tData?.transfers?.length || 0);
      setPendingTransfersCount(pCount);
      setPendingBills(Array.isArray(bData?.pending_bills) ? bData.pending_bills : []);

      const vehicles = (isService && !activeCust) ? [] : (Array.isArray(vData?.vehicles) ? vData.vehicles : (Array.isArray(vData) ? vData : []));
      const schedules = Array.isArray(mData?.schedules) ? mData.schedules : (Array.isArray(mData) ? mData : []);
      let centers = Array.isArray(cData?.service_centers) ? cData.service_centers : (Array.isArray(cData?.centers) ? cData.centers : (Array.isArray(cData) ? cData : []));
      const notifs = Array.isArray(notifData?.notifications) ? notifData.notifications : (Array.isArray(notifData?.items) ? notifData.items : (Array.isArray(notifData) ? notifData : []));

      const seenCenterKeys = new Set();
      centers = centers.filter(c => {
        if (!c) return false;
        const key = `${(c.name || '').toLowerCase().trim()}::${(c.city || '').toLowerCase().trim()}`;
        if (seenCenterKeys.has(key)) return false;
        seenCenterKeys.add(key);
        return true;
      });

      if (!isService && user?.city && user.city.trim()) {
        const userCityLower = user.city.toLowerCase().trim();
        const cityFiltered = centers.filter(c => c.city && c.city.toLowerCase().trim() === userCityLower);
        if (cityFiltered.length > 0) {
          centers = cityFiltered;
        }
      }

      const today = new Date();
      const getDueDate = (s) => s.next_due_date || s.next_service_date || s.scheduled_date;
      const overdue = schedules.filter(s => getDueDate(s) && new Date(getDueDate(s)) < today);
      const upcoming = schedules.filter(s => getDueDate(s) && new Date(getDueDate(s)) >= today);

      let services = [];
      try {
        const sd = await servicesAPI.getAll({ limit: 5 });
        services = Array.isArray(sd?.records) ? sd.records : (Array.isArray(sd?.services) ? sd.services : (Array.isArray(sd) ? sd : []));
      } catch (err) {
        console.error('Failed to load services:', err);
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
    } catch (err) { if (err) undefined; }
  }, [selectedCustomer, searchedCustomer, isService, user]);

  const handleUsernameSearch = async (e) => {
    e?.preventDefault?.();
    const query = usernameInput.trim().replace(/^@/, '');
    if (!query) {
      setCustomerSearchError('Please enter a customer username');
      return;
    }
    setCustomerSearchError('');
    setCustomerSearchLoading(true);
    try {
      const uData = await usersAPI.getById(query);
      if (!uData || !uData.id) {
        setCustomerSearchError(`No customer found with username '@${query}'`);
        return;
      }
      setSearchedCustomer(uData);
      if (selectCustomer) {
        selectCustomer(uData);
      }
      const vData = await vehiclesAPI.getByOwner(uData.id);
      const list = Array.isArray(vData?.vehicles) ? vData.vehicles : (Array.isArray(vData) ? vData : []);
      setVehiclesList(list);
      if (list.length > 0) {
        setSelectedVehicle(list[0]);
      } else {
        setSelectedVehicle(null);
      }
    } catch (err) {
      setCustomerSearchError(err.response?.data?.message || `Unable to locate customer with username '@${query}'`);
    } finally {
      setCustomerSearchLoading(false);
    }
  };

  const handleResetCustomer = () => {
    setUsernameInput('');
    setSearchedCustomer(null);
    if (clearCustomer) {
      clearCustomer();
    }
    setCustomerSearchError('');
    setSelectedVehicle(null);
    setVehiclesList([]);
  };

  const handlePayPendingBill = (bill) => {
    setSelectedBillToPay(bill);
    setShowBillPaymentModal(true);
  };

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
    socket.on('service-center:menu-updated', handleMaintenanceUpdated);
    socket.on('service-center:updated', handleMaintenanceUpdated);
    socket.on('new_notification', handleNotification);
    socket.on('notification', handleNotification);
    socket.on('service_receipt_created', fetchStats);
    socket.on('payment_successful', fetchStats);

    const onCustomEvent = () => fetchStats();
    window.addEventListener('service-center:menu-updated', onCustomEvent);
    let bc = null;
    try {
      bc = new BroadcastChannel('autotrack_service_centers');
      bc.onmessage = () => fetchStats();
    } catch { }

    return () => {
      socket.off('vehicle:created', handleVehicleCreated);
      socket.off('vehicle:transferred', handleVehicleTransferred);
      socket.off('maintenance:updated', handleMaintenanceUpdated);
      socket.off('maintenance:created', handleMaintenanceUpdated);
      socket.off('maintenance_response', handleMaintenanceUpdated);
      socket.off('service_center_response', handleMaintenanceUpdated);
      socket.off('service-center:menu-updated', handleMaintenanceUpdated);
      socket.off('service-center:updated', handleMaintenanceUpdated);
      socket.off('new_notification', handleNotification);
      socket.off('notification', handleNotification);
      window.removeEventListener('service-center:menu-updated', onCustomEvent);
      if (bc) bc.close();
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

      <div className="bg-gradient-to-r from-slate-950 via-[#0B1536] to-indigo-950 text-white rounded-2xl p-6 sm:p-8 border border-indigo-900/60 shadow-xl relative overflow-hidden isolate [transform:translate3d(0,0,0)] [backface-visibility:hidden] [-webkit-backface-visibility:hidden]">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(37,99,235,0.18),transparent_60%)] pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_left,rgba(99,102,241,0.14),transparent_60%)] pointer-events-none" />

        <div className="hidden sm:block absolute top-0 right-0 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="hidden sm:block absolute bottom-0 left-1/3 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10 isolate antialiased [text-rendering:optimizeLegibility]">
          <div className="space-y-2 relative z-10">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full text-xs font-bold bg-blue-900/60 border border-blue-500/40 text-cyan-300 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span>{isService ? 'Workshop Operations Hub' : 'My Car Care Hub'}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white antialiased">
              Welcome, <span className="text-blue-100 sm:text-transparent sm:bg-clip-text sm:bg-gradient-to-r sm:from-white sm:via-slate-100 sm:to-blue-200 font-black inline-block antialiased [-webkit-font-smoothing:antialiased]">{selectedCustomer?.name || getFullName(user) || user?.name || 'User'}</span>
            </h1>

            <p className="text-xs sm:text-sm text-slate-200 max-w-xl leading-relaxed relative z-10 font-normal antialiased [-webkit-font-smoothing:antialiased]">
              {isService
                ? 'Manage assigned customer maintenance bookings, respond to slot requests, and log verified service invoices.'
                : 'Keep track of your car services, book mechanic appointments, and view your complete repair history.'
              }
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {isService ? (
              <>
                <Link
                  to="/dashboard/maintenance/assigned"
                  className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-blue-600/25 transition-all flex items-center gap-2"
                >
                  <CalendarCheck className="w-4 h-4" />
                  <span>Incoming Appointments</span>
                </Link>
                <Link
                  to="/dashboard/services/new"
                  className="px-4 py-2.5 bg-slate-800/90 hover:bg-slate-700/90 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-indigo-900/60 transition-colors flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4 text-emerald-400" />
                  <span>Log Service Record</span>
                </Link>
              </>
            ) : (
              <>
                <Link
                  to="/dashboard/emergency"
                  className="px-4 py-2.5 bg-gradient-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-rose-600/30 transition-all flex items-center gap-1.5 animate-pulse"
                >
                  <Siren className="w-4 h-4" />
                  <span>Roadside Help</span>
                </Link>

                <button
                  type="button"
                  onClick={() => handleOpenScheduleModal()}
                  className="px-4 py-2.5 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white text-xs sm:text-sm font-bold rounded-xl shadow-md shadow-blue-600/25 transition-all flex items-center gap-2 cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book a Service</span>
                </button>

                <Link
                  to="/dashboard/vehicles"
                  className="px-4 py-2.5 bg-slate-800/90 hover:bg-slate-700/90 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-indigo-900/60 transition-colors flex items-center gap-1.5"
                >
                  <Car className="w-4 h-4 text-emerald-400" />
                  <span>My Vehicles</span>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>

      {pendingBills.length > 0 && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 sm:p-5 text-emerald-950 shadow-xs space-y-3 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/80 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                <CreditCard className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-sm font-black text-emerald-950">
                    You have {pendingBills.length} Service Invoice{pendingBills.length > 1 ? 's' : ''} Ready for Payment!
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-emerald-200 text-emerald-900 border border-emerald-300">
                    Workshop Bill
                  </span>
                </div>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Your workshop has completed repairs and issued official invoices. Pay now using JazzCash, EasyPaisa, or Card.
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            {pendingBills.map(bill => {
              const meta = bill.metadata || {};
              const sTitle = meta.service_title || bill.service_title || 'Vehicle Mechanical Repair';
              const labor = Number(meta.labor_fee || bill.base_fee || 0);
              const parts = Number(meta.parts_fee || bill.emergency_surcharge || 0);
              const total = Number(bill.amount || 0);

              return (
                <div
                  key={bill.id}
                  className="bg-white rounded-xl border border-emerald-200 p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-2xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-extrabold text-sm text-slate-900">{sTitle}</span>
                      <span className="font-mono text-[10px] bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                        Invoice #{bill.transaction_id || bill.id.slice(0, 8).toUpperCase()}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      {bill.service_center_name && (
                        <span className="text-blue-600 font-bold">Workshop: {bill.service_center_name}</span>
                      )}
                      <span>Labor: PKR {labor.toLocaleString()}</span>
                      <span>•</span>
                      <span>Parts: PKR {parts.toLocaleString()}</span>
                    </div>
                    {meta.notes && (
                      <p className="text-[11px] text-slate-600 italic">Notes: {meta.notes}</p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Total Due</span>
                      <span className="text-base font-black text-emerald-700">PKR {total.toLocaleString()}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handlePayPendingBill(bill)}
                      className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>Pay Invoice Now</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {pendingTransfersCount > 0 && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 sm:p-5 text-amber-950 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <ArrowRightLeft className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-sm font-black text-amber-950">
                  Action Required: You have {pendingTransfersCount} Pending Vehicle Ownership Transfer{pendingTransfersCount > 1 ? 's' : ''}!
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-amber-200 text-amber-900 border border-amber-300">
                  Ownership Notification
                </span>
              </div>
              <p className="text-xs text-amber-800 mt-1">
                A title transfer request was submitted to your account. Review the vehicle details and accept title ownership to complete registration in your garage.
              </p>
            </div>
          </div>
          <Link
            to="/dashboard/vehicles/transfer?tab=pending"
            className="px-4 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors shrink-0 flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
          >
            <span>Review & Accept Title</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      )}

      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">

        <div className="bg-white border border-slate-200/90 hover:border-blue-300 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                {isService ? 'Registered Fleet' : 'My Vehicles'}
              </p>
              <p className="text-2xl sm:text-3xl font-black text-slate-900 mt-1">{stats.totalVehicles}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-blue-100 to-indigo-100 text-blue-600 flex items-center justify-center text-lg shadow-sm shadow-blue-500/10">
              <Car className="w-6 h-6" />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 font-medium mt-2">
            {isService ? 'Tracked in network' : 'Registered in garage'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 hover:border-cyan-300 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Upcoming Services</p>
              <p className="text-2xl sm:text-3xl font-black text-blue-600 mt-1">{stats.upcomingMaintenance}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-cyan-100 to-blue-100 text-cyan-600 flex items-center justify-center text-lg shadow-sm shadow-cyan-500/10">
              <Clock className="w-6 h-6" />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 font-medium mt-2">Scheduled services & bookings</p>
        </div>

        <div className="bg-white border border-slate-200/90 hover:border-amber-300 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Overdue Services</p>
              <p className="text-2xl sm:text-3xl font-black text-amber-600 mt-1">{stats.overdueMaintenance}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-600 flex items-center justify-center text-lg shadow-sm shadow-amber-500/10">
              <AlertTriangle className="w-6 h-6" />
            </div>
          </div>
          <p className="text-[11px] text-amber-600 font-bold mt-2">
            {stats.overdueMaintenance > 0 ? 'Service needed soon' : 'All services up to date'}
          </p>
        </div>

        <div className="bg-white border border-slate-200/90 hover:border-emerald-300 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Past Services</p>
              <p className="text-2xl sm:text-3xl font-black text-emerald-600 mt-1">{stats.recentServices}</p>
            </div>
            <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-emerald-100 to-teal-100 text-emerald-600 flex items-center justify-center text-lg shadow-sm shadow-emerald-500/10">
              <FileText className="w-6 h-6" />
            </div>
          </div>
          <p className="text-[11px] text-slate-500 font-medium mt-2">Completed service entries</p>
        </div>

      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

        <div className="lg:col-span-8 space-y-6">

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
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${isAccepted ? 'bg-emerald-100 text-emerald-700' :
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

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-2xs overflow-hidden">
            <div className="flex flex-col gap-3 pb-4 border-b border-slate-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="text-[10px] font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded uppercase tracking-wider">
                    {isService ? 'Vehicle Registry' : 'My Garage'}
                  </span>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mt-1">
                    {isService ? 'Active Vehicle Summary' : 'Selected Car Details'}
                  </h3>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-semibold text-slate-500">
                    {isService ? 'Active Customer:' : 'Active Account:'}
                  </span>
                  <span className="text-[11px] font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded max-w-[180px] sm:max-w-none truncate">
                    {activeCustomer?.username ? `@${activeCustomer.username}` : (activeCustomer?.name || (isService ? 'None selected' : `@${user?.username || 'user'}`))}
                  </span>
                </div>
              </div>

              {isService && (
                <div className="pt-2">
                  <form onSubmit={handleUsernameSearch} className="flex flex-col sm:flex-row gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={usernameInput}
                        onChange={(e) => setUsernameInput(e.target.value)}
                        placeholder="Search customer by unique username..."
                        className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="submit"
                        disabled={customerSearchLoading}
                        className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 disabled:opacity-50 cursor-pointer shadow-xs"
                      >
                        {customerSearchLoading ? 'Searching...' : 'Find Customer'}
                      </button>
                      {(searchedCustomer || selectedCustomer) && (
                        <button
                          type="button"
                          onClick={handleResetCustomer}
                          className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                  </form>

                  {customerSearchError && (
                    <p className="text-xs text-rose-600 font-semibold mt-1.5">{customerSearchError}</p>
                  )}

                  {activeCustomer && (
                    <div className="mt-2 text-xs text-slate-700 bg-blue-50/80 border border-blue-200 rounded-xl p-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <User className="w-4 h-4 text-blue-600 shrink-0" />
                        <span className="font-bold text-slate-900">{activeCustomer.name || 'Customer'}</span>
                        {activeCustomer.username && (
                          <span className="font-mono text-xs font-bold text-blue-700 bg-blue-100 px-1.5 py-0.5 rounded">
                            @{activeCustomer.username}
                          </span>
                        )}
                        <span className="text-slate-500 font-mono text-[11px]">({activeCustomer.email || activeCustomer.phone || 'Verified'})</span>
                      </div>
                      <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Customer Active
                      </span>
                    </div>
                  )}
                </div>
              )}

              {vehiclesList.length > 0 && (
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-xs font-bold text-slate-500 shrink-0">Select Vehicle:</span>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
                    {vehiclesList.map(v => {
                      const isSelected = selectedVehicle?.id === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelectedVehicle(v)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer border whitespace-nowrap shrink-0 ${isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                            : 'bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200'
                            }`}
                        >
                          <Car className="w-3.5 h-3.5 shrink-0" />
                          <span>{v.make} {v.model}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono ${isSelected ? 'bg-blue-700 text-blue-100' : 'bg-slate-200 text-slate-600'
                            }`}>
                            {v.registration_number || v.license_plate || v.vin?.slice(0, 8) || 'Car'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {vehiclesList.length === 0 ? (
              <div className="text-center py-10 px-4">
                <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                  <Car className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">No vehicles</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1 mb-4">
                  {isService
                    ? (activeCustomer
                      ? `No vehicles found for @${activeCustomer.username || activeCustomer.name}. Register their vehicle below.`
                      : 'No customer selected. Search for a customer using their unique @username above to view or register their vehicles.')
                    : 'Your garage registry is empty. Vehicles are added and verified by authorized service centers during your service visits, or transferred upon purchase.'}
                </p>
                {isService && (
                  <Link to="/dashboard/vehicles/new" state={activeCustomer ? { owner_id: activeCustomer.id, owner_name: activeCustomer.name } : undefined}>
                    <Button size="sm" variant="primary">
                      <Plus className="w-3.5 h-3.5 mr-1" />
                      Register Customer Vehicle
                    </Button>
                  </Link>
                )}
              </div>
            ) : (
              <div className="mt-5 space-y-4">

                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-base sm:text-lg font-extrabold text-slate-900 truncate">
                        {selectedVehicle?.make} {selectedVehicle?.model} ({selectedVehicle?.year || 'N/A'})
                      </h4>
                      <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-md uppercase font-mono">
                        {selectedVehicle?.registration_number || selectedVehicle?.vin || 'REGISTERED'}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                      <span>VIN: <strong className="font-mono text-slate-800">{selectedVehicle?.vin || 'N/A'}</strong></span>
                      <span className="text-slate-400 hidden sm:inline">•</span>
                      <span>Odometer: <strong className="text-slate-800">{selectedVehicle?.current_mileage ? `${Number(selectedVehicle.current_mileage).toLocaleString()} KM` : 'N/A'}</strong></span>
                      <span className="text-slate-400 hidden sm:inline">•</span>
                      <span>Color: <strong className="text-slate-800">{selectedVehicle?.color || 'N/A'}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleOpenScheduleModal(selectedVehicle)}
                      className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Book Service</span>
                    </button>

                    <Link to="/dashboard/vehicles">
                      <Button size="sm" variant="secondary">
                        View All
                      </Button>
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <div className="rounded-xl p-3 bg-slate-50 border border-slate-200 flex sm:flex-col justify-between items-center sm:items-start gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Activity className="w-3.5 h-3.5 text-blue-500" />
                      <span className="font-medium">Car Condition</span>
                    </div>
                    <div className="text-right sm:text-left">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 capitalize">
                        {selectedVehicle?.status || 'Active'}
                      </div>
                      <div className="text-[10px] text-emerald-600 font-semibold">Ready for the road</div>
                    </div>
                  </div>

                  <div className="rounded-xl p-3 bg-slate-50 border border-slate-200 flex sm:flex-col justify-between items-center sm:items-start gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <Droplet className="w-3.5 h-3.5 text-amber-500" />
                      <span className="font-medium">Engine Fuel</span>
                    </div>
                    <div className="text-right sm:text-left">
                      <div className="text-xs sm:text-sm font-bold text-slate-900 capitalize">
                        {selectedVehicle?.fuel_type || 'Petrol / Hybrid'}
                      </div>
                      <div className="text-[10px] text-slate-500">Fuel & Engine Type</div>
                    </div>
                  </div>

                  <div className="rounded-xl p-3 bg-slate-50 border border-slate-200 flex sm:flex-col justify-between items-center sm:items-start gap-1.5">
                    <div className="flex items-center gap-1.5 text-xs text-slate-500">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="font-medium">Car Ownership</span>
                    </div>
                    <div className="text-right sm:text-left">
                      <div className="text-xs sm:text-sm font-bold text-slate-900">Verified</div>
                      <div className="text-[10px] text-emerald-600 font-semibold">Registered to account</div>
                    </div>
                  </div>
                </div>

              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-2xs">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Upcoming Services & Reminders
                </h3>
                <p className="text-xs text-slate-500">
                  Next service dates, mileage limits, and mechanic appointments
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
                <p>No upcoming services scheduled yet.</p>
                <div className="mt-3">
                  <Link to="/dashboard/maintenance/new">
                    <Button size="sm" variant="secondary">Book a Service</Button>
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
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${isOverdue ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800'
                          }`}>
                          <Wrench className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              {sch.service_type || sch.task_name || sch.description || 'Periodic Service'}
                            </p>
                            {sch.distance_km != null && (
                              <span className="text-[10px] font-semibold text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-100">
                                {Number(sch.distance_km).toFixed(1)} km
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500">
                            Due: {sch.next_due_date ? new Date(sch.next_due_date).toLocaleDateString() : (sch.due_date ? new Date(sch.due_date).toLocaleDateString() : 'Scheduled')}
                            {sch.interval_km ? ` • Every ${sch.interval_km.toLocaleString()} KM` : ''}
                            {sch.service_charge != null && ` • Svc: ${sch.service_charge == 0 ? 'FREE' : `PKR ${sch.service_charge}`}`}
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

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6 shadow-2xs overflow-hidden">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">
                  {isService ? 'Workshop Service Records' : 'Car Service & Maintenance History'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isService
                    ? 'Records and customer receipts issued by your workshop'
                    : 'A simple record of oil changes, repairs, and receipts for your vehicles'}
                </p>
              </div>

              <Link to="/dashboard/services">
                <span className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1 cursor-pointer">
                  <span>View All Logs</span>
                  <ArrowRight className="w-3 h-3" />
                </span>
              </Link>
            </div>

            {servicesList.length === 0 ? (
              <div className="bg-slate-50 border border-slate-200/80 rounded-2xl p-6 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                  <FileText className="w-5 h-5" />
                </div>
                <h4 className="text-xs sm:text-sm font-bold text-slate-800">No service history yet</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  Whenever you get an oil change, tune-up, or repair, log it here to keep your car&apos;s history clean and organized.
                </p>
                <div className="pt-2">
                  <Link to="/dashboard/services/new">
                    <Button size="sm" variant="secondary">Add a Service Record</Button>
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {servicesList.slice(0, 5).map((srv) => (
                  <div
                    key={srv.id}
                    className="p-3.5 sm:p-4 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-slate-50 hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 mt-0.5">
                        <Wrench className="w-4 h-4" />
                      </div>
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-slate-900 text-xs sm:text-sm">
                            {srv.service_type || srv.description || 'Car Service & Maintenance'}
                          </span>
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Saved in Log</span>
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600 text-[11px] sm:text-xs">
                          <span>Date: <strong className="text-slate-800">{srv.service_date ? new Date(srv.service_date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Recent'}</strong></span>
                          {srv.mileage && (
                            <span>Mileage: <strong className="text-slate-800">{Number(srv.mileage).toLocaleString()} km</strong></span>
                          )}
                          {srv.service_center_name && (
                            <span>Workshop: <strong className="text-slate-800">{srv.service_center_name}</strong></span>
                          )}
                        </div>

                        {srv.parts_replaced && (
                          <p className="text-xs text-slate-600">
                            <span className="text-slate-500 font-medium">New Parts Fitted: </span>
                            <span className="font-semibold text-slate-800">{srv.parts_replaced}</span>
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-200">
                      <div className="text-left sm:text-right">
                        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Paid</div>
                        <div className="font-black text-slate-900 text-xs sm:text-sm">
                          {srv.cost ? `PKR ${Number(srv.cost).toLocaleString()}` : 'Free / Included'}
                        </div>
                      </div>

                      <Link
                        to={`/dashboard/services/${srv.id}`}
                        className="px-2.5 py-1 bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 rounded-lg text-xs font-bold transition-colors shrink-0 shadow-2xs"
                      >
                        View Receipt
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        <div className="lg:col-span-4 space-y-6">

          <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-slate-900 pb-2 border-b border-slate-100">
              Quick Actions
            </h3>

            <div className="space-y-2">
              {isService ? (
                <>
                  <Link
                    to="/dashboard/maintenance/assigned"
                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-200 transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                        <CalendarCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600">Incoming Appointments</p>
                        <p className="text-[10px] text-slate-500">Manage customer booking requests</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-blue-600" />
                  </Link>

                  <Link
                    to="/dashboard/emergency"
                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-rose-50/60 hover:border-rose-200 transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-rose-100 text-rose-600 flex items-center justify-center">
                        <Siren className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-rose-600">Roadside Dispatch</p>
                        <p className="text-[10px] text-slate-500">Respond to active emergency requests</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-rose-600" />
                  </Link>

                  <Link
                    to="/dashboard/services/new"
                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-emerald-50/60 hover:border-emerald-200 transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-600 flex items-center justify-center">
                        <FileText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-600">Log Service Record</p>
                        <p className="text-[10px] text-slate-500">Issue verified invoice & maintenance entry</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    to="/dashboard/service-centers"
                    className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-blue-50/60 hover:border-blue-200 transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-600 flex items-center justify-center">
                        <MapPin className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-slate-900 group-hover:text-blue-600">Find Repair Shops</p>
                        <p className="text-[10px] text-slate-500">Search mechanics and workshops near you</p>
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
                        <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-600">Transfer Car Ownership</p>
                        <p className="text-[10px] text-slate-500">Transfer car to a new owner easily</p>
                      </div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-emerald-600" />
                  </Link>
                </>
              )}

              <Link
                to="/dashboard/services"
                className="p-3 rounded-xl border border-slate-200/80 bg-slate-50/70 hover:bg-purple-50/60 hover:border-purple-200 transition-all flex items-center justify-between group"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-900 group-hover:text-purple-600">Service History</p>
                    <p className="text-[10px] text-slate-500">Past repairs and receipts</p>
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-600" />
              </Link>
            </div>
          </div>

          {!isService && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {user?.city ? `Repair Shops in ${user.city}` : 'Recommended Repair Shops'}
                  </h3>
                  {user?.city && (
                    <p className="text-[10px] text-slate-500">Showing trusted mechanics in your city</p>
                  )}
                </div>
                <Link to="/dashboard/service-centers" className="text-[11px] font-semibold text-blue-600 hover:text-blue-700">
                  View All
                </Link>
              </div>

              {serviceCenters.length === 0 ? (
                <div className="bg-slate-50 rounded-xl p-4 text-center text-xs text-slate-500">
                  <p>No repair shops listed {user?.city ? `in ${user.city}` : ''} currently.</p>
                  <Link to="/dashboard/service-centers" className="text-blue-600 font-semibold mt-1 inline-block">
                    Browse All Repair Shops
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

                        <div className="flex items-center justify-between text-[11px] bg-slate-100/70 px-2 py-1 rounded-lg">
                          <span className="text-slate-500">Service Rates:</span>
                          <span className="font-bold text-blue-700 font-mono">
                            From PKR {Number(hub.minPrice || 1200).toLocaleString()}
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                          <Link
                            to="/dashboard/service-centers"
                            className="text-[10px] font-bold text-blue-600 hover:text-blue-800"
                          >
                            View Menu & Prices →
                          </Link>
                          <Link
                            to={`/dashboard/maintenance/new?centerId=${hid}`}
                            className="px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold rounded transition-colors shrink-0"
                          >
                            Book Appointment
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          <div className="bg-slate-900 text-white rounded-2xl p-5 border border-slate-800 shadow-xs space-y-2">
            <div className="flex items-center gap-2 text-xs font-bold text-blue-400 uppercase tracking-wider">
              <Building2 className="w-4 h-4" />
              <span>About AutoTrack</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              AutoTrack helps you keep track of your car's maintenance, service history, and appointments in one easy place.
            </p>
          </div>

        </div>

      </div>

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

      {showBillPaymentModal && selectedBillToPay && (
        <PaymentModal
          isOpen={showBillPaymentModal}
          onClose={() => {
            setShowBillPaymentModal(false);
            setSelectedBillToPay(null);
          }}
          onPaymentSuccess={async () => {
            setShowBillPaymentModal(false);
            setSelectedBillToPay(null);
            await fetchStats();
          }}
          quote={{
            base_fee: Number(selectedBillToPay.metadata?.labor_fee || selectedBillToPay.base_fee || 0),
            emergency_surcharge: Number(selectedBillToPay.metadata?.parts_fee || selectedBillToPay.emergency_surcharge || 0),
            distance_charge: 0,
            platform_fee: Number(selectedBillToPay.platform_fee || 50),
            total: Number(selectedBillToPay.amount || 0),
            service_title: selectedBillToPay.metadata?.service_title || selectedBillToPay.service_title || 'Vehicle Mechanical Repair Invoice'
          }}
          initialMethod="jazzcash"
          bookingId={selectedBillToPay.booking_id || selectedBillToPay.id}
          bookingType="service_receipt"
        />
      )}

    </div>
  );
}
