import React, { useEffect, useState, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../../services/axiosInstance';
import { servicesAPI } from '../../services/servicesAPI';
import { maintenanceAPI } from '../maintenanceAPI';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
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
  Sparkles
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

  // Reschedule/Counter-offer modal
  const [rescheduleModalOpen, setRescheduleModalOpen] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleNotes, setRescheduleNotes] = useState('');
  const [rescheduleCost, setRescheduleCost] = useState('');

  // Log to Service Record modal
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logForm, setLogForm] = useState({
    cost: '',
    mileage: '',
    service_date: new Date().toISOString().split('T')[0],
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
    } catch (err) {
      setError('Failed to fetch assigned maintenance schedules');
      console.error(err);
    } finally {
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
      setError(err.response?.data?.message || `Failed to ${action} schedule`);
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
    setLogForm({
      cost: s.estimated_cost || s.price || '',
      mileage: s.vehicle?.mileage || s.mileage || '',
      service_date: new Date().toISOString().split('T')[0],
      notes: s.notes || s.description || '',
      invoice_url: '',
      service_type: s.service_name || s.service_type || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    try {
      setIsLoading(true);
      const vId = selectedSchedule.vehicle_id || selectedSchedule.vehicle?.id;
      if (vId) {
        await servicesAPI.create(vId, {
          service_type: logForm.service_type || 'Scheduled Maintenance',
          cost: Number(logForm.cost) || 0,
          mileage: Number(logForm.mileage) || 0,
          service_date: logForm.service_date,
          notes: logForm.notes,
          invoice_url: logForm.invoice_url,
          service_center_id: selectedSchedule.service_center_id || undefined,
          service_id: selectedSchedule.service_id || undefined
        });
      }

      await maintenanceAPI.complete(selectedSchedule.id, {
        performed_date: logForm.service_date,
        cost: Number(logForm.cost) || 0
      });

      setLogModalOpen(false);
      await fetchSchedules();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to complete and log service record');
    } finally {
      setIsLoading(false);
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
    return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  if (isLoading && !schedules.length) return <Loader fullScreen />;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-up">
      {/* Header */}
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
          {/* View Toggle */}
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

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-sm font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {/* Calendar View Mode */}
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
          {/* Filter Bar */}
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

      {/* Bookings List */}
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
                {/* Left: Vehicle & Owner Info */}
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

                {/* Right: Actions */}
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

      {/* Counter-Offer / Reschedule Modal */}
      {rescheduleModalOpen && selectedSchedule && (
        <Modal 
          isOpen={rescheduleModalOpen} 
          onClose={() => setRescheduleModalOpen(false)}
          title="Propose Counter-Offer / Reschedule Slot"
        >
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Propose an alternate available date or estimated cost to the vehicle owner. They will be notified to accept or adjust.
            </p>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Proposed Slot Date *</label>
              <input
                type="date"
                value={rescheduleDate}
                onChange={(e) => setRescheduleDate(e.target.value)}
                required
                className="input-field w-full"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Estimated Cost (PKR)</label>
              <input
                type="number"
                value={rescheduleCost}
                onChange={(e) => setRescheduleCost(e.target.value)}
                placeholder="e.g. 8500"
                className="input-field w-full"
              />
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

      {/* Log Service Record Modal */}
      {logModalOpen && selectedSchedule && (
        <Modal
          isOpen={logModalOpen}
          onClose={() => setLogModalOpen(false)}
          title="Log to Official Service Record & Invoice"
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            <p className="text-xs text-slate-500">
              Mark this schedule as completed and issue a tamper-proof service entry for the vehicle's digital logbook.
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
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Final Cost (PKR) *</label>
                <input
                  type="number"
                  value={logForm.cost}
                  onChange={(e) => setLogForm({ ...logForm, cost: e.target.value })}
                  required
                  placeholder="e.g. 12500"
                  className="input-field w-full"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Vehicle Mileage (KM)</label>
                <input
                  type="number"
                  value={logForm.mileage}
                  onChange={(e) => setLogForm({ ...logForm, mileage: e.target.value })}
                  placeholder="e.g. 45000"
                  className="input-field w-full"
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
                {isLoading ? 'Saving...' : '💾 Verify & Issue Service Record'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
