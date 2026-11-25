import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { 
  Wrench, 
  Car, 
  ChevronLeft, 
  Calendar, 
  Clock, 
  Building2, 
  MapPin, 
  Phone, 
  Check, 
  X, 
  CheckCircle2, 
  AlertCircle, 
  RotateCcw, 
  FileText, 
  Navigation, 
  ShieldCheck, 
  ArrowRight,
  User,
  Mail,
  Loader2
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { useSocket } from '../../../hooks/useSocket';
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { servicesAPI } from '../../services/servicesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import { calculateServiceCharges, getServiceChargeBadge } from '../../../utils/serviceCharges';
import { formatDate } from '../../../utils/formatters';

export default function MaintenanceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  
  const [schedule, setSchedule] = useState(null);
  const [vehicle, setVehicle] = useState(null);
  const [assignedCenter, setAssignedCenter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState('');
  const [accessError, setAccessError] = useState(null);

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [newDateInput, setNewDateInput] = useState('');
  const [newTimeInput, setNewTimeInput] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  
  const [logForm, setLogForm] = useState({
    cost: '',
    mileage: '',
    service_date: new Date().toISOString().split('T')[0],
    notes: '',
    invoice_url: '',
    service_type: ''
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setAccessError(null);
      const s = await maintenanceAPI.getById(id);
      setSchedule(s);
      
      const vId = s.vehicle_id || (typeof s.vehicle === 'object' ? s.vehicle?.id : null);
      if (vId) {
        try {
          const v = await vehiclesAPI.getById(vId);
          setVehicle(v);
        } catch {
        }
      }

      const assignedId = s.assigned_to || (typeof s.service_center === 'object' ? s.service_center?.id : null);
      if (assignedId) {
        try {
          const c = await serviceCentersAPI.getById(assignedId);
          if (c) setAssignedCenter(c);
        } catch {
        }
      }
    } catch (err) {
      console.error('Failed to load schedule:', err);
      const status = err.response?.status;
      const errMsg = err.response?.data?.error || err.response?.data?.message;
      if (status === 403) {
        setAccessError(errMsg || 'This maintenance schedule is assigned to a different service center. Only the assigned workshop or vehicle owner can view and manage this reservation.');
      } else if (status === 404) {
        setAccessError('Maintenance schedule not found or has been removed.');
      }
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  useEffect(() => {
    if (socket && user?.id) {
      socket.emit('join-user', user.id);
      socket.on('maintenance-update', (data) => {
        if (data?.schedule?.id === id) {
          setSchedule(data.schedule);
        }
      });
      return () => socket.off('maintenance-update');
    }
  }, [socket, user, id]);

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { action: 'accept' });
      setSchedule(updated.schedule || updated);
      setFeedbackNotice('Maintenance appointment successfully accepted!');
      setTimeout(() => setFeedbackNotice(''), 4000);
    } catch {
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    if (!window.confirm('Are you sure you want to decline this appointment request?')) return;
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { action: 'reject' });
      setSchedule(updated.schedule || updated);
      setFeedbackNotice('Appointment request rejected.');
      setTimeout(() => setFeedbackNotice(''), 4000);
    } catch {
    } finally {
      setActionLoading(false);
    }
  };

  const openRescheduleModal = () => {
    const rawDate = currentSchedule?.next_service_date || currentSchedule?.next_due_date || currentSchedule?.scheduled_date;
    setNewDateInput(rawDate ? new Date(rawDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]);
    setNewTimeInput(currentSchedule?.scheduled_time || '10:00');
    setRescheduleNotes('');
    setRescheduleModalOpen(true);
  };

  const handleConfirmReschedule = async (e) => {
    e.preventDefault();
    if (!newDateInput) return;
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { 
        action: 'reschedule', 
        proposed_date: newDateInput,
        proposed_time: newTimeInput || undefined,
        notes: rescheduleNotes || undefined
      });
      const timeStr = newTimeInput ? ` at ${newTimeInput}` : '';
      setSchedule(prev => ({
        ...(updated.schedule || updated || prev),
        next_service_date: newDateInput,
        scheduled_time: newTimeInput || prev?.scheduled_time,
        status: 'rescheduled'
      }));
      setRescheduleModalOpen(false);
      setFeedbackNotice(`Appointment successfully rescheduled to ${newDateInput}${timeStr}! Both parties notified.`);
      setTimeout(() => setFeedbackNotice(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to reschedule appointment');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!window.confirm('Cancel this maintenance reservation?')) return;
    setActionLoading(true);
    try {
      await maintenanceAPI.delete(id);
      navigate('/dashboard/maintenance');
    } catch {
    } finally {
      setActionLoading(false);
    }
  };

  const openCompleteModal = () => {
    const rawDate = currentSchedule?.scheduled_date || currentSchedule?.next_service_date || currentSchedule?.next_due_date;
    const formattedDate = rawDate ? String(rawDate).split('T')[0] : new Date().toISOString().split('T')[0];

    setLogForm({
      cost: currentSchedule?.estimated_cost || currentSchedule?.price || 4500,
      mileage: currentVehicle?.mileage || currentSchedule?.mileage || 38400,
      service_date: formattedDate,
      service_time: currentSchedule?.scheduled_time || '10:00',
      notes: currentSchedule?.description || currentSchedule?.notes || 'Periodic maintenance performed as scheduled.',
      invoice_url: '',
      service_type: currentSchedule?.service_name || currentSchedule?.service_type || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.complete(id, {
        service_date: logForm.service_date,
        performed_date: logForm.service_date,
        service_time: logForm.service_time,
        service_mileage: Number(logForm.mileage) || 0,
        mileage: Number(logForm.mileage) || 0,
        cost: Number(logForm.cost) || 0,
        service_type: logForm.service_type || 'Scheduled Maintenance',
        notes: logForm.notes,
        invoice_url: logForm.invoice_url
      });

      const updatedSchedule = updated?.schedule || updated;
      setSchedule(updatedSchedule);
      if (currentVehicle && logForm.mileage) {
        setVehicle(prev => prev ? { ...prev, mileage: Math.max(Number(prev.mileage) || 0, Number(logForm.mileage)) } : prev);
      }
      setLogModalOpen(false);
      setFeedbackNotice(`Service completed and recorded into vehicle history logbook! Odometer updated to ${Number(logForm.mileage).toLocaleString()} km.`);
      setTimeout(() => setFeedbackNotice(''), 5000);
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to complete and log service.');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading && !schedule) return <Loader fullScreen />;

  if (accessError) {
    return (
      <div className="max-w-2xl mx-auto my-12 bg-white rounded-3xl border border-rose-200 p-8 shadow-xs text-center space-y-4 animate-fade-up">
        <div className="w-16 h-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
          <ShieldCheck className="w-8 h-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Access Restricted</h2>
          <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
            {accessError}
          </p>
        </div>
        <div className="pt-2">
          <Link
            to="/dashboard/maintenance"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl shadow-xs transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Return to Maintenance Dashboard</span>
          </Link>
        </div>
      </div>
    );
  }

  const currentSchedule = schedule || {
    id,
    service_name: '40,000 km Major Periodic Maintenance',
    service_type: 'oil_change',
    status: 'pending',
    next_service_date: '2026-10-15',
    distance_km: 3.8,
    service_charge: 0,
    estimated_cost: 8500,
    description: 'Scheduled engine synthetic oil change, spark plug inspection, brake pads service, and computerized telemetry scan.',
    assigned_center_name: ''
  };

  const currentVehicle = vehicle || {
    id: currentSchedule.vehicle_id || 'e1bb43ea-f406-44c9-a2f3-9e9eb06c2d63',
    make: currentSchedule.vehicle_make || 'Honda',
    model: currentSchedule.vehicle_model || 'Civic Oriel Turbo',
    year: 2022,
    license_plate: currentSchedule.license_plate || 'ICT-LE-842',
    vin: currentSchedule.vin || '1HGCR2F83HA982145',
    mileage: 38400
  };

  const customerName = currentSchedule.customer_name || 
    (currentSchedule.customer_first_name ? `${currentSchedule.customer_first_name} ${currentSchedule.customer_last_name || ''}`.trim() : null) || 
    currentSchedule.first_name ? `${currentSchedule.first_name} ${currentSchedule.last_name || ''}`.trim() : null;
  const customerEmail = currentSchedule.customer_email || currentSchedule.email || null;
  const customerPhone = currentSchedule.customer_phone || currentSchedule.phone || null;
  const customerUsername = currentSchedule.customer_username || currentSchedule.username || null;

  const userRole = String(user?.role || '').toUpperCase();
  const isOwner = userRole === 'OWNER' || (!userRole && String(currentSchedule.user_id) === String(user?.id));
  const isService = ['SERVICE_CENTER', 'MECHANIC'].includes(userRole);
  const statusNorm = String(currentSchedule.status || 'pending').toLowerCase();
  
  const canRespond = isService && statusNorm === 'pending';
  const canComplete = (isOwner || isService) && (statusNorm === 'approved' || statusNorm === 'accepted');

  const dueDate = currentSchedule.next_service_date || currentSchedule.next_due_date || currentSchedule.scheduled_date;
  const dist = currentSchedule.distance_km != null ? Number(currentSchedule.distance_km) : 0;
  const sCharge = currentSchedule.service_charge != null ? Number(currentSchedule.service_charge) : 0;
  const badge = getServiceChargeBadge(dist);

  const centerName = assignedCenter?.name || currentSchedule.assigned_center_name || currentSchedule.service_center_name;
  
  const rawAddr = assignedCenter?.address || currentSchedule.service_center_address;
  const rawCity = assignedCenter?.city || currentSchedule.service_center_city;
  let centerAddress = null;
  if (rawAddr && rawCity) {
    centerAddress = rawAddr.toLowerCase().includes(rawCity.toLowerCase())
      ? rawAddr
      : `${rawAddr}, ${rawCity}`;
  } else if (rawAddr || rawCity) {
    centerAddress = rawAddr || rawCity;
  } else if (centerName && centerName.includes('AutoTrack Premier Care Hub')) {
    centerAddress = 'Plot 42, Industrial Area, Sector I-9/3, Islamabad';
  } else if (centerName && centerName.includes('Capital EV')) {
    centerAddress = 'Plot 15, Sector F-8 Markaz, Islamabad';
  }

  const centerPhone = assignedCenter?.phone || currentSchedule.service_center_phone || (
    centerName && centerName.includes('AutoTrack Premier Care Hub') ? '+92 51 4448921' : (
      centerName && centerName.includes('Capital EV') ? '+92-51-2856100' : null
    )
  );

  const formatTimeSlot = (start, end) => {
    if (!start || !end) return null;
    const formatH = (t) => {
      const parts = String(t).split(':');
      let h = parseInt(parts[0], 10);
      const m = parts[1] || '00';
      const ampm = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
    };
    return `${formatH(start)} – ${formatH(end)} (Mon – Sat)`;
  };

  const centerHours = (assignedCenter?.opening_time && assignedCenter?.closing_time)
    ? formatTimeSlot(assignedCenter.opening_time, assignedCenter.closing_time)
    : ((currentSchedule.service_center_opening_time && currentSchedule.service_center_closing_time)
      ? formatTimeSlot(currentSchedule.service_center_opening_time, currentSchedule.service_center_closing_time)
      : (centerName && centerName.includes('AutoTrack Premier Care Hub') ? '08:30 AM – 07:30 PM (Mon – Sat)' : null));

  const formatSlotTime = (t) => {
    if (!t) return null;
    const parts = String(t).split(':');
    let h = parseInt(parts[0], 10);
    if (isNaN(h)) return t;
    const m = parts[1] || '00';
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${ampm}`;
  };

  const getStatusBadge = (st) => {
    const s = String(st || '').toLowerCase();
    if (s === 'approved' || s === 'accepted') {
      return <span className="text-xs font-semibold text-emerald-600">· Approved</span>;
    }
    if (s === 'completed') {
      return <span className="text-xs font-semibold text-blue-600">· Completed</span>;
    }
    if (s === 'cancelled' || s === 'rejected') {
      return <span className="text-xs font-semibold text-rose-600">· Declined</span>;
    }
    if (s === 'rescheduled') {
      return <span className="text-xs font-semibold text-indigo-600">· Rescheduled</span>;
    }
    return <span className="text-xs font-semibold text-amber-600">· Pending Approval</span>;
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 animate-fade-up">
      
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <Link 
              to="/dashboard/maintenance"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors cursor-pointer"
              title="Back to Maintenance"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>

            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Wrench className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  {currentSchedule.service_name || currentSchedule.service_type || 'Maintenance Booking'}
                </h1>
                {getStatusBadge(currentSchedule.status)}
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Target Vehicle: <Link to={`/dashboard/vehicles/${currentVehicle.id}`} className="font-bold text-blue-600 hover:underline">{currentVehicle.make} {currentVehicle.model}</Link> ({currentVehicle.license_plate})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {isOwner && statusNorm !== 'completed' && statusNorm !== 'cancelled' && (
              <button
                type="button"
                onClick={openRescheduleModal}
                disabled={actionLoading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Propose Alternative Date</span>
              </button>
            )}

            {canRespond && (
              <>
                <button
                  type="button"
                  onClick={handleApprove}
                  disabled={actionLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Accept Request</span>
                </button>
                <button
                  type="button"
                  onClick={openRescheduleModal}
                  disabled={actionLoading}
                  className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reschedule</span>
                </button>
                <button
                  type="button"
                  onClick={handleReject}
                  disabled={actionLoading}
                  className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Decline</span>
                </button>
              </>
            )}

            {canComplete && (
              <button
                type="button"
                onClick={openCompleteModal}
                disabled={actionLoading}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Log Completed Service</span>
              </button>
            )}

            {statusNorm !== 'completed' && (
              <button
                type="button"
                onClick={handleCancel}
                disabled={actionLoading}
                className="px-3 py-2 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
              >
                Cancel
              </button>
            )}
          </div>
        </div>
      </div>

      {feedbackNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{feedbackNotice}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Scheduled Date</span>
            <Calendar className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums">
            {dueDate ? formatDate(dueDate) : 'Flexible'}
          </p>
          <p className="text-[10px] text-slate-500 font-medium mt-1 flex items-center gap-1">
            <Clock className="w-3 h-3 text-blue-500 inline shrink-0" />
            <span>{currentSchedule.scheduled_time ? formatSlotTime(currentSchedule.scheduled_time) : '10:00 AM window'}</span>
            <span className="text-slate-400">· Confirmed</span>
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Distance</span>
            <Navigation className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums font-mono">
            {dist.toFixed(1)} <span className="text-xs text-slate-500 font-sans">km</span>
          </p>
          <p className="text-[10px] text-emerald-600 font-bold mt-1">
            {sCharge === 0 ? 'Free Service Charge' : `PKR ${sCharge} charge`}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Estimated Cost</span>
            <FileText className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums font-mono">
            PKR {Number(currentSchedule.estimated_cost || 4500).toLocaleString()}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Transparent workshop pricing</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Booking Status</span>
            <ShieldCheck className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-xl font-black text-slate-900 capitalize">
            {statusNorm}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Service center workflow</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">       
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Wrench className="w-4 h-4 text-blue-600" />
                Service Scope & Requirement Details
              </h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">TASK-LOG</span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3.5 rounded-xl border border-slate-100">
              {currentSchedule.description || 'Routine scheduled maintenance and vehicle diagnostics inspection according to OEM schedule.'}
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs pt-1">
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Service Type</span>
                <span className="font-bold text-slate-800 capitalize">{currentSchedule.service_type || 'Periodic Care'}</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Daily Usage</span>
                <span className="font-bold text-slate-800">{currentSchedule.daily_usage_km || 35} km/day</span>
              </div>
              <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                <span className="text-[10px] text-slate-400 block font-semibold">Service Interval</span>
                <span className="font-bold text-slate-800 font-mono">{currentSchedule.interval_miles || 5000} km</span>
              </div>
            </div>

            {(currentSchedule.notes || currentSchedule.special_instructions) && (
              <div className="mt-3 p-3.5 bg-amber-50/90 border border-amber-200 rounded-xl space-y-1.5 shadow-2xs">
                <div className="flex items-center gap-1.5 text-amber-900 font-extrabold text-[11px] uppercase tracking-wider">
                  <FileText className="w-3.5 h-3.5 text-amber-700" />
                  <span>Customer Notes & Scheduling Instructions</span>
                </div>
                <p className="text-xs text-amber-950 font-medium whitespace-pre-wrap leading-relaxed">
                  {currentSchedule.notes || currentSchedule.special_instructions}
                </p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                Assigned Service Center
              </h3>
              <span className="text-xs font-semibold text-blue-600">
                · Verified Hub
              </span>
            </div>

            {centerName ? (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h4 className="text-sm font-black text-slate-900">
                    {centerName}
                  </h4>
                  <div className="space-y-1.5 mt-2 text-xs text-slate-600">
                    {centerAddress && (
                      <p className="flex items-center gap-2">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{centerAddress}</span>
                      </p>
                    )}
                    {centerPhone && (
                      <p className="flex items-center gap-2">
                        <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{centerPhone}</span>
                      </p>
                    )}
                    {centerHours && (
                      <p className="flex items-center gap-2">
                        <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span>{centerHours}</span>
                      </p>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <div className="p-3 bg-blue-50/70 border border-blue-100 rounded-xl text-center">
                    <span className="text-[10px] font-bold text-blue-600 block uppercase">Transit</span>
                    <span className="text-base font-black text-blue-900 font-mono">
                      {dist > 0 ? `${dist.toFixed(1)} km` : 'Local Hub'}
                    </span>
                    <span className="text-[10px] text-slate-500 block">
                      {dist > 0 ? `approx. ${Math.round(dist * 3 + 2)} mins` : 'On premise'}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-500 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-slate-400 shrink-0" />
                <span>No workshop assigned yet. You can assign or dispatch this schedule from the booking dashboard.</span>
              </div>
            )}
          </div>

        </div>

        <div className="lg:col-span-1 space-y-6">
          {(customerName || customerEmail || customerPhone || customerUsername) && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <User className="w-4 h-4 text-blue-600" />
                  Vehicle Owner
                </h3>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                  Verified Owner
                </span>
              </div>

              <div className="space-y-3 text-xs">
                {customerName && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Full Name</span>
                    <span className="font-bold text-slate-900">{customerName}</span>
                  </div>
                )}
                {customerUsername && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Handle</span>
                    <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-100">
                      @{customerUsername}
                    </span>
                  </div>
                )}
                {customerPhone && (
                  <div className="flex items-center justify-between py-1 border-b border-slate-50">
                    <span className="text-slate-500">Phone</span>
                    <a href={`tel:${customerPhone}`} className="font-bold text-emerald-700 hover:underline flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      <span>{customerPhone}</span>
                    </a>
                  </div>
                )}
                {customerEmail && (
                  <div className="flex items-center justify-between py-1">
                    <span className="text-slate-500">Email</span>
                    <a href={`mailto:${customerEmail}`} className="font-medium text-slate-700 truncate max-w-[150px] hover:underline flex items-center gap-1">
                      <Mail className="w-3 h-3 text-slate-400" />
                      <span className="truncate">{customerEmail}</span>
                    </a>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Car className="w-4 h-4 text-blue-600" />
                Target Vehicle
              </h3>
              <Link 
                to={`/dashboard/vehicles/${currentVehicle.id}`}
                className="text-[11px] font-bold text-blue-600 hover:text-blue-800 flex items-center gap-0.5"
              >
                <span>View Book</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Make & Model</span>
                <span className="font-bold text-slate-800">{currentVehicle.make} {currentVehicle.model}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Model Year</span>
                <span className="font-bold text-slate-800">{currentVehicle.year || '2022'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">License Plate</span>
                <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-800">
                  {currentVehicle.license_plate || 'Unassigned'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Current Odometer</span>
                <span className="font-mono font-semibold text-slate-800">
                  {currentVehicle.mileage ? `${Number(currentVehicle.mileage).toLocaleString()} km` : '38,400 km'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-500">VIN Number</span>
                <span className="font-mono text-[11px] text-slate-600 truncate max-w-[120px] select-all">
                  {currentVehicle.vin || '1HGCR2F83HA982145'}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 rounded-2xl border border-slate-200 p-5 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              Need to adjust this slot?
            </h4>
            <p className="text-xs text-slate-500 leading-relaxed">
              You can adjust the appointment date without cancelling the service request.
            </p>
            <button
              type="button"
              onClick={openRescheduleModal}
              className="w-full py-2 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer shadow-2xs"
            >
              Propose Alternative Date
            </button>
          </div>

        </div>

      </div>

      <Modal
        isOpen={logModalOpen}
        onClose={() => !actionLoading && setLogModalOpen(false)}
        title="Complete & Log to Official Vehicle Book"
        size="md"
      >
        <form onSubmit={handleCompleteSubmit} className="space-y-4">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-1">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-800 text-xs">
                {currentVehicle.make} {currentVehicle.model} ({currentVehicle.year || '—'})
              </span>
              <span className="font-mono text-slate-700 font-bold text-xs bg-white px-2 py-0.5 rounded-md border border-slate-200">
                {currentVehicle.license_plate || 'Unassigned'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span>Appointment: <strong>{dueDate ? formatDate(dueDate) : 'Flexible'}</strong></span>
              <span>·</span>
              <span>Scheduled Window: <strong>{currentSchedule.scheduled_time ? formatSlotTime(currentSchedule.scheduled_time) : '10:00 AM window'}</strong></span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Service Type *</label>
              <input
                type="text"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                value={logForm.service_type}
                onChange={(e) => setLogForm({ ...logForm, service_type: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Completion Date *</label>
                <input
                  type="date"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  value={logForm.service_date}
                  onChange={(e) => setLogForm({ ...logForm, service_date: e.target.value })}
                  required
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">Time *</label>
                <input
                  type="time"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                  value={logForm.service_time || '10:00'}
                  onChange={(e) => setLogForm({ ...logForm, service_time: e.target.value })}
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Final Total Cost (PKR) *</label>
              <input
                type="number"
                placeholder="e.g. 8500"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                value={logForm.cost}
                onChange={(e) => setLogForm({ ...logForm, cost: e.target.value })}
                required
                min="0"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Current Odometer (km) *</label>
              <input
                type="number"
                placeholder="e.g. 38400"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                value={logForm.mileage}
                onChange={(e) => setLogForm({ ...logForm, mileage: e.target.value })}
                required
                min="0"
              />
            </div>
          </div>

          <div className="text-xs">
            <label className="block font-bold text-slate-700 mb-1">Work Description & Notes</label>
            <textarea
              rows={3}
              placeholder="Describe work completed, diagnostics, parts replaced..."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              value={logForm.notes}
              onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setLogModalOpen(false)}
              disabled={actionLoading}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
            >
              {actionLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Saving & Logging...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Save & Complete Log</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={rescheduleModalOpen}
        onClose={() => setRescheduleModalOpen(false)}
        title="Reschedule Maintenance Appointment"
        size="md"
      >
        <form onSubmit={handleConfirmReschedule} className="space-y-4 text-xs">
          <p className="text-slate-500 leading-relaxed">
            Select a new date and time for this service reservation. Both parties will receive an update notification.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">New Appointment Date *</label>
              <input
                type="date"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                value={newDateInput}
                onChange={(e) => setNewDateInput(e.target.value)}
                required
                min={new Date().toISOString().split('T')[0]}
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Appointment Time *</label>
              <input
                type="time"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
                value={newTimeInput}
                onChange={(e) => setNewTimeInput(e.target.value)}
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Quick Slot Presets</label>
            <div className="flex flex-wrap gap-1.5">
              {['09:00', '10:30', '12:00', '14:30', '16:00', '17:30'].map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setNewTimeInput(slot)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-medium transition-colors cursor-pointer ${
                    newTimeInput === slot
                      ? 'bg-blue-600 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {formatSlotTime(slot)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Notes / Reason for Rescheduling</label>
            <textarea
              rows={2}
              placeholder="e.g. Technician slot confirmed for 10:30 AM."
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600"
              value={rescheduleNotes}
              onChange={(e) => setRescheduleNotes(e.target.value)}
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setRescheduleModalOpen(false)}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={actionLoading}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5"
            >
              {actionLoading ? 'Saving...' : 'Confirm Rescheduled Appointment'}
            </button>
          </div>
        </form>
      </Modal>

    </div>
  );
}
