import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../../services/axiosInstance';
import { servicesAPI } from '../../services/servicesAPI';
import { maintenanceAPI } from '../maintenanceAPI';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useSocket } from '../../../hooks/useSocket';
import BookingCalendar from '../components/BookingCalendar';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  FileText, 
  Calendar, 
  CalendarDays,
  List,
  Car, 
  User, 
  Phone, 
  ExternalLink,
  ChevronRight,
  Sparkles,
  Banknote,
  Receipt
} from 'lucide-react';

export default function AssignedMaintenanceSchedules() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get('view') === 'calendar' ? 'calendar' : 'list';
  const [viewType, setViewType] = useState(initialView);
  const [schedules, setSchedules] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });

  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleTime, setRescheduleTime] = useState('10:00');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleCost, setRescheduleCost] = useState('');

  const [logModalOpen, setLogModalOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [successNotice, setSuccessNotice] = useState('');
  const [logForm, setLogForm] = useState({
    cost: '',
    mileage: '',
    service_date: new Date().toISOString().split('T')[0],
    service_time: '10:00',
    notes: '',
    invoice_url: '',
    service_type: ''
  });

  const fetchSchedules = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = {
        page: pagination.page,
        limit: pagination.limit
      };
      if (statusFilter) {
        params.status = statusFilter;
      }
      const res = await axiosInstance.get('/maintenance/assigned', { params });
      const data = res.data;
      setSchedules(Array.isArray(data.data) ? data.data : (Array.isArray(data.schedules) ? data.schedules : []));
      if (data.meta) {
        setPagination(data.meta);
      }
      setError('');
    } catch (err) { if (err) undefined; } finally {
      setIsLoading(false);
    }
  }, [pagination.page, pagination.limit, statusFilter]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  useEffect(() => {
    if (socket && user?.id) {
      socket.emit('join-user', user.id);
      const handleUpdate = () => fetchSchedules();
      socket.on('maintenance-update', handleUpdate);
      socket.on('maintenance:updated', handleUpdate);
      socket.on('maintenance:created', handleUpdate);
      return () => {
        socket.off('maintenance-update', handleUpdate);
        socket.off('maintenance:updated', handleUpdate);
        socket.off('maintenance:created', handleUpdate);
      };
    }
  }, [socket, user, fetchSchedules]);

  const handleRespond = async (scheduleId, action, extra = {}) => {
    try {
      setIsLoading(true);
      await maintenanceAPI.respond(scheduleId, { action, ...extra });
      await fetchSchedules();
      setRescheduleModalOpen(false);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update schedule');
    } finally {
      setIsLoading(false);
    }
  };

  const openRescheduleModal = (s) => {
    setSelectedSchedule(s);
    setRescheduleDate(s.next_service_date ? s.next_service_date.split('T')[0] : '');
    setRescheduleCost(s.estimated_cost || s.price || '');
    setRescheduleNotes('');
    setRescheduleModalOpen(true);
  };

  const openLogModal = (s) => {
    setSelectedSchedule(s);
    const rawDate = s.scheduled_date || s.next_service_date || s.next_due_date;
    const formattedDate = rawDate ? String(rawDate).split('T')[0] : new Date().toISOString().split('T')[0];

    setLogForm({
      cost: s.estimated_cost || s.price || '',
      mileage: s.vehicle?.mileage || s.mileage || '',
      service_date: formattedDate,
      service_time: s.scheduled_time || '10:00',
      notes: s.notes || s.description || '',
      invoice_url: '',
      service_type: s.service_name || s.service_type || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchedule || actionLoading) return;
    try {
      setActionLoading(true);
      await maintenanceAPI.complete(selectedSchedule.id, {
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

      setLogModalOpen(false);
      setSuccessNotice(`Service completed and recorded into vehicle history logbook! Odometer updated to ${Number(logForm.mileage).toLocaleString()} km.`);
      setTimeout(() => setSuccessNotice(''), 5000);
      await fetchSchedules();
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to complete service.');
    } finally {
      setActionLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const norm = String(status || '').toLowerCase();
    switch (norm) {
      case 'approved':
      case 'accepted':
        return <span className="px-2.5 py-1 text-xs font-bold bg-emerald-100 text-emerald-800 rounded-full border border-emerald-200">CONFIRMED</span>;
      case 'completed':
        return <span className="px-2.5 py-1 text-xs font-bold bg-blue-100 text-blue-800 rounded-full border border-blue-200">COMPLETED</span>;
      case 'cancelled':
      case 'rejected':
        return <span className="px-2.5 py-1 text-xs font-bold bg-rose-100 text-rose-800 rounded-full border border-rose-200">{norm.toUpperCase()}</span>;
      case 'counter_offered':
      case 'rescheduled':
        return <span className="px-2.5 py-1 text-xs font-bold bg-purple-100 text-purple-800 rounded-full border border-purple-200">COUNTER-OFFER</span>;
      case 'pending':
      default:
        return <span className="px-2.5 py-1 text-xs font-bold bg-amber-100 text-amber-800 rounded-full border border-amber-200">PENDING APPROVAL</span>;
    }
  };

  const formatDate = (date) => {
    if (!date) return 'Flexible Date';
    try {
      if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
        const [year, month, day] = date.trim().split('-').map(Number);
        return new Date(year, month - 1, day).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      }
      return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return String(date);
    }
  };

  if (isLoading && !schedules.length) return <Loader fullScreen />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-up">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Incoming Workshop Appointments
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review customer service requests, accept slots, propose counter-offers, and record verified invoices.
          </p>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => {
                setViewType('list');
                setSearchParams({ view: 'list' });
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewType === 'list'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewType('calendar');
                setSearchParams({ view: 'calendar' });
              }}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                viewType === 'calendar'
                  ? 'bg-white text-blue-600 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarDays className="w-3.5 h-3.5" />
              <span>Calendar View</span>
            </button>
          </div>

          <Link to="/dashboard/services/new">
            <Button variant="primary" size="sm">
              + Log New Service Record
            </Button>
          </Link>
        </div>
      </div>

      {successNotice && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{successNotice}</span>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-sm font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {viewType === 'calendar' ? (
        <BookingCalendar
          schedules={schedules}
          mode="workshop"
          onRespond={handleRespond}
          onReschedule={async (schedule, newDate, extra) => {
            await handleRespond(schedule.id, 'reschedule', {
              counter_date: newDate,
              counter_cost: extra?.cost ? Number(extra.cost) : undefined,
              notes: extra?.notes
            });
          }}
          onLogService={openLogModal}
        />
      ) : (
        <>
          
          <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 flex-wrap">
              <span className="text-xs font-bold text-slate-500 uppercase">Filter Status:</span>
              <div className="flex flex-wrap gap-1.5">
                {['', 'pending', 'approved', 'completed', 'rejected'].map(st => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => {
                      setStatusFilter(st);
                      setPagination(p => ({ ...p, page: 1 }));
                    }}
                    className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-colors cursor-pointer ${
                      statusFilter === st 
                        ? 'bg-blue-600 text-white shadow-xs' 
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {st === '' ? 'All Bookings' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <span className="text-xs font-bold text-slate-500">
              Showing {schedules.length} {pagination.total ? `of ${pagination.total}` : ''} bookings
            </span>
          </div>

      {schedules.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center shadow-2xs">
          <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
            <Calendar className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-slate-900">No Assigned Schedules Found</h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto mt-1 mb-4">
            Incoming booking requests from vehicle owners in your vicinity will appear here for slot acceptance.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {schedules.map((s) => {
            const statusNorm = String(s.status || '').toLowerCase();
            const isPending = statusNorm === 'pending';
            const isApproved = statusNorm === 'approved' || statusNorm === 'accepted';
            const isCompleted = statusNorm === 'completed';

            return (
              <div 
                key={s.id} 
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs hover:shadow-xs transition-all flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                
                <div className="flex items-start gap-4 min-w-0">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                    <Car className="w-6 h-6 text-blue-400" />
                  </div>

                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="text-base font-extrabold text-slate-900 truncate">
                        {s.vehicle?.make || 'Vehicle'} {s.vehicle?.model || ''}
                      </h3>
                      {getStatusBadge(s.status)}
                    </div>

                    <p className="text-xs text-slate-600 font-medium">
                      Service: <span className="font-bold text-slate-900">{s.service_name || s.service_type || s.title || 'General Maintenance'}</span>
                    </p>

                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 pt-1">
                      <span className="flex items-center gap-1 font-semibold text-slate-700">
                        <Calendar className="w-3.5 h-3.5 text-blue-600" />
                        Due: {formatDate(s.next_service_date || s.next_due_date)}
                      </span>

                      <span className="flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {s.first_name ? `${s.first_name} ${s.last_name || ''}` : 'Customer'}
                      </span>

                      {s.phone && (
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5 text-emerald-600" />
                          {s.phone}
                        </span>
                      )}

                      {s.vehicle?.vin && (
                        <span className="text-[11px] font-mono text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded">
                          VIN: {s.vehicle.vin}
                        </span>
                      )}
                    </div>

                    {s.notes && (
                      <p className="text-xs text-slate-500 italic bg-slate-50 p-2 rounded-lg mt-2 border border-slate-100">
                        "{s.notes}"
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                  {isPending && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRespond(s.id, 'accept')}
                        className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Accept Slot</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => openRescheduleModal(s)}
                        className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Clock className="w-4 h-4" />
                        <span>Counter-Offer</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (window.confirm('Are you sure you want to decline this request?')) {
                            handleRespond(s.id, 'reject');
                          }
                        }}
                        className="px-3 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-xl border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Decline</span>
                      </button>
                    </>
                  )}

                  {isApproved && (
                    <button
                      type="button"
                      onClick={() => openLogModal(s)}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileText className="w-4 h-4" />
                      <span>Log Service Invoice</span>
                    </button>
                  )}

                  <Link
                    to={`/dashboard/maintenance/${s.id}`}
                    className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl transition-colors flex items-center gap-1"
                  >
                    <span>Details</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
      </>
      )}

      {rescheduleModalOpen && selectedSchedule && (
        <Modal 
          isOpen={rescheduleModalOpen} 
          onClose={() => setRescheduleModalOpen(false)}
          title="Propose Counter-Offer / Reschedule Slot"
        >
          <div className="space-y-4">
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {selectedSchedule.vehicle?.make || 'Vehicle'} {selectedSchedule.vehicle?.model || ''} ({selectedSchedule.vehicle?.license_plate || 'No Plate'})
                </span>
                <span className="font-mono text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                  Current: {formatDate(selectedSchedule.next_service_date || selectedSchedule.next_due_date)}
                </span>
              </div>
              <p className="text-[11px] text-amber-900">
                Service: <strong>{selectedSchedule.service_name || selectedSchedule.service_type || 'General Maintenance'}</strong>
                {selectedSchedule.phone && <span> · Customer: {selectedSchedule.first_name || ''} ({selectedSchedule.phone})</span>}
              </p>
              {selectedSchedule.notes && (
                <p className="text-[11px] text-slate-600 italic mt-1 pt-1 border-t border-amber-200/60">
                  Owner's Notes: "{selectedSchedule.notes}"
                </p>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Propose an alternate available date, exact workshop time window, or updated cost estimate to the vehicle owner.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Proposed Slot Date *</label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                  min={new Date().toISOString().split('T')[0]}
                  className="input-field w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Appointment Time *</label>
                <input
                  type="time"
                  value={rescheduleTime}
                  onChange={(e) => setRescheduleTime(e.target.value)}
                  required
                  className="input-field w-full font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Estimated Cost (PKR)</label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">PKR</span>
                <input
                  type="number"
                  value={rescheduleCost}
                  onChange={(e) => setRescheduleCost(e.target.value)}
                  placeholder="e.g. 8500"
                  className="input-field w-full pl-12 font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Workshop Note for Owner</label>
              <textarea
                value={rescheduleNotes}
                onChange={(e) => setRescheduleNotes(e.target.value)}
                rows={3}
                placeholder="e.g. Parts arrive Tuesday morning; slot available Wednesday 10:00 AM."
                className="input-field w-full"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setRescheduleModalOpen(false)}>
                Cancel
              </Button>
              <Button 
                variant="primary" 
                onClick={() => handleRespond(selectedSchedule.id, 'reschedule', {
                  proposed_date: rescheduleDate,
                  proposed_time: rescheduleTime,
                  proposed_cost: rescheduleCost ? Number(rescheduleCost) : undefined,
                  notes: rescheduleNotes
                })}
                disabled={!rescheduleDate}
              >
                Send Counter-Offer
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {logModalOpen && selectedSchedule && (
        <Modal
          isOpen={logModalOpen}
          onClose={() => setLogModalOpen(false)}
          title="Log to Official Service Record & Invoice"
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-900">
                  {selectedSchedule.vehicle?.make || 'Vehicle'} {selectedSchedule.vehicle?.model || ''} ({selectedSchedule.vehicle?.license_plate || 'No Plate'})
                </span>
                <span className="text-[11px] font-bold text-blue-700 bg-blue-100 px-2 py-0.5 rounded">
                  VIN: {selectedSchedule.vehicle?.vin?.slice(0, 10) || 'Verified'}
                </span>
              </div>
              <p className="text-[11px] text-blue-900">
                Customer: <strong>{selectedSchedule.first_name ? `${selectedSchedule.first_name} ${selectedSchedule.last_name || ''}` : 'Vehicle Owner'}</strong>
                {selectedSchedule.phone && <span> · Tel: {selectedSchedule.phone}</span>}
              </p>
              {selectedSchedule.notes && (
                <p className="text-[11px] text-slate-600 italic mt-1 pt-1 border-t border-blue-200/60">
                  Initial Booking Request: "{selectedSchedule.notes}"
                </p>
              )}
            </div>

            <p className="text-xs text-slate-500">
              Mark this schedule as completed and issue a verified service invoice entry stored directly in the vehicle's immutable maintenance logbook.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Service Type *</label>
                <input
                  type="text"
                  value={logForm.service_type}
                  onChange={(e) => setLogForm({ ...logForm, service_type: e.target.value })}
                  required
                  className="input-field w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Service Date *</label>
                <input
                  type="date"
                  value={logForm.service_date}
                  onChange={(e) => setLogForm({ ...logForm, service_date: e.target.value })}
                  required
                  className="input-field w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Final Invoice Total (PKR) *</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400">PKR</span>
                  <input
                    type="number"
                    value={logForm.cost}
                    onChange={(e) => setLogForm({ ...logForm, cost: e.target.value })}
                    required
                    placeholder="e.g. 12500"
                    className="input-field w-full pl-12 font-mono font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Verified Vehicle Mileage (KM)</label>
                <input
                  type="number"
                  value={logForm.mileage}
                  onChange={(e) => setLogForm({ ...logForm, mileage: e.target.value })}
                  placeholder="e.g. 45000"
                  className="input-field w-full font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Technician Notes & Replaced Parts</label>
              <textarea
                value={logForm.notes}
                onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                rows={3}
                placeholder="e.g. Replaced engine oil (5W-30), OEM oil filter, inspected front brake pads."
                className="input-field w-full"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setLogModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={isLoading}>
                {isLoading ? 'Saving...' : 'Verify & Issue Service Record'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
