import React, { useEffect, useState, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import axiosInstance from '../../../services/axiosInstance';
import { maintenanceAPI } from '../maintenanceAPI';
import { servicesAPI } from '../../services/servicesAPI';
import { useAuth } from '../../../hooks/useAuth';
import { useSocket } from '../../../hooks/useSocket';
import BookingCalendar from '../components/BookingCalendar';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import { 
  Calendar as CalendarIcon, 
  Wrench, 
  Plus, 
  ArrowLeft,
  CheckCircle2,
  RefreshCw,
  SlidersHorizontal
} from 'lucide-react';
import Button from '../../../components/common/Button';

export default function MaintenanceCalendarPage() {
  const { user } = useAuth();
  const { socket } = useSocket();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Log to Service Record modal state
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [selectedSchedule, setSelectedSchedule] = useState(null);
  const [logSubmitting, setLogSubmitting] = useState(false);
  const [logForm, setLogForm] = useState({
    cost: '',
    mileage: '',
    service_date: new Date().toISOString().split('T')[0],
    notes: '',
    invoice_url: '',
    service_type: ''
  });

  const normalizedRole = String(user?.role || '').toLowerCase();
  const isWorkshop = normalizedRole === 'service_center' || normalizedRole === 'service';
  const isAdmin = normalizedRole === 'admin';
  const isOwner = !isWorkshop && !isAdmin;

  const fetchCalendarData = useCallback(async () => {
    setLoading(true);
    try {
      if (isWorkshop || isAdmin) {
        // Fetch assigned schedules for workshop
        const res = await axiosInstance.get('/maintenance/assigned', { params: { limit: 100 } });
        const data = res.data;
        const list = Array.isArray(data.data) ? data.data : (Array.isArray(data.schedules) ? data.schedules : []);
        setSchedules(list);
      } else {
        // Fetch user's vehicle maintenance schedules
        const data = await maintenanceAPI.getAll({ limit: 100 });
        const list = Array.isArray(data) ? data : (data.schedules || data.items || []);
        setSchedules(list);
      }
      setError('');
    } catch (err) {
      console.error('Failed to load maintenance calendar data:', err);
      setError('Unable to sync calendar schedules');
    } finally {
      setLoading(false);
    }
  }, [isWorkshop, isAdmin]);

  useEffect(() => {
    fetchCalendarData();
  }, [fetchCalendarData]);

  // Real-time socket updates
  useEffect(() => {
    if (socket && user?.id) {
      socket.emit('join-user', user.id);
      if (isAdmin) socket.emit('join-admin');

      const handleUpdate = () => fetchCalendarData();
      socket.on('maintenance-update', handleUpdate);
      socket.on('maintenance:updated', handleUpdate);
      socket.on('maintenance:created', handleUpdate);

      return () => {
        socket.off('maintenance-update', handleUpdate);
        socket.off('maintenance:updated', handleUpdate);
        socket.off('maintenance:created', handleUpdate);
      };
    }
  }, [socket, user, isAdmin, fetchCalendarData]);

  const handleRespond = async (scheduleId, action, extra = {}) => {
    try {
      await maintenanceAPI.respond(scheduleId, { action, ...extra });
      await fetchCalendarData();
    } catch (err) {
      setError(err.response?.data?.message || `Failed to ${action} appointment`);
    }
  };

  const handleReschedule = async (schedule, newDateStr, extra = {}) => {
    try {
      if (isWorkshop) {
        await maintenanceAPI.respond(schedule.id, {
          action: 'reschedule',
          counter_date: newDateStr,
          counter_cost: extra.cost ? Number(extra.cost) : undefined,
          notes: extra.notes
        });
      } else {
        await maintenanceAPI.update(schedule.id, {
          scheduled_date: newDateStr,
          next_service_date: newDateStr,
          notes: extra.notes ? `${schedule.notes || ''}\nRescheduled to: ${newDateStr}` : schedule.notes
        });
      }
      await fetchCalendarData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to reschedule appointment');
    }
  };

  const openLogServiceModal = (schedule) => {
    setSelectedSchedule(schedule);
    setLogForm({
      cost: schedule.estimated_cost || schedule.price || '',
      mileage: schedule.vehicle?.mileage || schedule.mileage || '',
      service_date: new Date().toISOString().split('T')[0],
      notes: schedule.notes || schedule.description || '',
      invoice_url: '',
      service_type: schedule.service_name || schedule.service_type || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    setLogSubmitting(true);
    try {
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
      await fetchCalendarData();
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to record completed service record');
    } finally {
      setLogSubmitting(false);
    }
  };

  const handleNewSchedule = (prefilledDate) => {
    navigate(`/dashboard/maintenance/new?date=${prefilledDate}`);
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 animate-fade-up">
      {/* Header Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 bg-blue-600 text-white rounded-xl shadow-xs">
              <CalendarIcon className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900 tracking-tight m-0">
                {isWorkshop ? 'Workshop Booking & Service Calendar' : 'Fleet Maintenance Schedule Calendar'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 m-0">
                {isWorkshop 
                  ? 'Visual timeline of incoming customer appointments, hoist schedules, and counter-offer management.'
                  : 'Track and drag upcoming vehicle maintenance reminders, inspections, and booking appointments.'}
              </p>
            </div>
          </div>
        </div>

        {/* Top Actions */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={fetchCalendarData}
            className="flex items-center gap-1.5 text-xs text-slate-700"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate(isWorkshop ? '/dashboard/maintenance/assigned' : '/dashboard/maintenance')}
            className="flex items-center gap-1.5 text-xs text-slate-700"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Switch to List View</span>
          </Button>

          <Button
            variant="primary"
            size="sm"
            onClick={() => handleNewSchedule(new Date().toISOString().split('T')[0])}
            className="flex items-center gap-1.5 text-xs bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Schedule</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="p-16 text-center bg-white rounded-2xl border border-slate-200 shadow-xs">
          <Loader size="md" />
          <p className="text-xs text-slate-500 font-medium mt-3">Loading calendar bookings...</p>
        </div>
      ) : (
        <BookingCalendar
          schedules={schedules}
          mode={isWorkshop ? 'workshop' : 'owner'}
          onRespond={isWorkshop ? handleRespond : null}
          onReschedule={handleReschedule}
          onLogService={openLogServiceModal}
          onNewSchedule={handleNewSchedule}
        />
      )}

      {/* Log as Service Record Modal */}
      {logModalOpen && selectedSchedule && (
        <Modal
          isOpen={logModalOpen}
          onClose={() => setLogModalOpen(false)}
          title="Convert Booking to Verified Service Record"
          size="md"
        >
          <form onSubmit={handleLogSubmit} className="space-y-4">
            <p className="text-xs text-slate-500 m-0">
              Recording this will generate an official verified service record in the vehicle's logbook and mark the booking as completed.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Service Type *</label>
                <input
                  type="text"
                  required
                  value={logForm.service_type}
                  onChange={(e) => setLogForm({ ...logForm, service_type: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Total Cost (PKR) *</label>
                  <input
                    type="number"
                    required
                    value={logForm.cost}
                    onChange={(e) => setLogForm({ ...logForm, cost: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Odometer Mileage (km)</label>
                  <input
                    type="number"
                    value={logForm.mileage}
                    onChange={(e) => setLogForm({ ...logForm, mileage: e.target.value })}
                    className="w-full border border-slate-300 rounded-xl p-2 text-xs focus:outline-none focus:border-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Service Date *</label>
                <input
                  type="date"
                  required
                  value={logForm.service_date}
                  onChange={(e) => setLogForm({ ...logForm, service_date: e.target.value })}
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Work Done / Invoice Notes</label>
                <textarea
                  rows={3}
                  value={logForm.notes}
                  onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
                  placeholder="Replaced engine oil (5W-30), oil filter, inspected front brake pads..."
                  className="w-full border border-slate-300 rounded-xl p-2 text-xs focus:outline-none focus:border-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
              <Button
                variant="outline"
                size="sm"
                type="button"
                onClick={() => setLogModalOpen(false)}
                disabled={logSubmitting}
                className="text-xs"
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                type="submit"
                disabled={logSubmitting}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {logSubmitting ? 'Saving...' : 'Confirm & Log Record'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
