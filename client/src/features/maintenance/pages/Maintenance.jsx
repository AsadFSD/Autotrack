import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { servicesAPI } from '../../services/servicesAPI';
import {
  fetchMaintenanceStart,
  fetchMaintenanceSuccess,
  fetchMaintenanceFailure,
} from '../maintenanceSlice';
import { fetchVehiclesSuccess } from '../../vehicles/vehiclesSlice';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
import Modal from '../../../components/common/Modal';
import { useAuth } from '../../../hooks/useAuth';
import { useSocket } from '../../../hooks/useSocket';
import BookingCalendar from '../components/BookingCalendar';
import { CalendarDays, List, Wrench, Plus, CalendarCheck, ChevronRight, Building2 } from 'lucide-react';
import AssignedMaintenanceSchedules from './AssignedMaintenanceSchedules';

const Maintenance = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialView = searchParams.get('view') === 'calendar' ? 'calendar' : 'list';
  const [viewType, setViewType] = useState(initialView);
  const { maintenance, isLoading, error } = useSelector((state) => state.maintenance);
  const { vehicles } = useSelector((state) => state.vehicles); 
  const { user } = useAuth();
  const { socket } = useSocket();
  const [filterVehicle, setFilterVehicle] = useState('');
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
  
  const normalizedRole = String(user?.role || '').toUpperCase();
  const isOwner = normalizedRole === 'OWNER';
  const isServiceCenter = ['SERVICE_CENTER', 'MECHANIC'].includes(normalizedRole);

  if (isServiceCenter) {
    return <AssignedMaintenanceSchedules />;
  }

  const fetchVehiclesList = useCallback(async () => {
    if (!isOwner || !user?.id) {
      dispatch(fetchVehiclesSuccess([]));
      return;
    }
    try {
      const data = await vehiclesAPI.getAll({ owner_id: user.id });
      const list = Array.isArray(data) ? data : (data.vehicles || []);
      const ownerOnly = list.filter(v => String(v.owner_id) === String(user.id) || String(v.current_owner_id) === String(user.id));
      dispatch(fetchVehiclesSuccess(ownerOnly));
    } catch (err) {
      console.error('Failed to fetch vehicles:', err);
    }
  }, [dispatch, isOwner, user?.id]);

  useEffect(() => {
    fetchVehiclesList();
  }, [fetchVehiclesList]);

  const formatServiceType = (type) => {
    if (!type) return 'General Service';
    if (type.includes('_')) {
      return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return type;
  };

  const getVehicleName = (schedule) => {
    if (schedule.vehicle && typeof schedule.vehicle === 'object') {
      const make = schedule.vehicle.make || '';
      const model = schedule.vehicle.model || '';
      if (make || model) return `${make} ${model}`.trim();
      if (schedule.vehicle.name) return schedule.vehicle.name;
    }
    if (typeof schedule.vehicle === 'string') return schedule.vehicle;
    
    if (schedule.vehicle_id && vehicles?.length > 0) {
      const foundVehicle = vehicles.find(v => String(v.id) === String(schedule.vehicle_id));
      if (foundVehicle) {
        const name = `${foundVehicle.make || ''} ${foundVehicle.model || ''}`.trim();
        if (name) return name;
        if (foundVehicle.name) return foundVehicle.name;
      }
    }
    
    if (schedule.vehicle_make || schedule.vehicle_model) {
      return `${schedule.vehicle_make || ''} ${schedule.vehicle_model || ''}`.trim();
    }

    return schedule.vehicle_name || 'My Vehicle';
  };

  const userVehicles = (vehicles || []).filter(v => 
    user?.id && isOwner && (String(v.owner_id) === String(user.id) || String(v.current_owner_id) === String(user.id))
  );

  const fetchMaintenance = useCallback(async () => {
    dispatch(fetchMaintenanceStart());
    try {
      const params = filterVehicle ? { vehicle_id: filterVehicle } : {};
      const data = isServiceCenter
        ? await maintenanceAPI.getAssignedSchedules(params).catch(() => ({ schedules: [] }))
        : await maintenanceAPI.getAll(params);
      const schedules = Array.isArray(data) ? data : (data.schedules || data.items || data.data || []);
      dispatch(fetchMaintenanceSuccess(schedules));
    } catch (err) { if (err) undefined; }
  }, [dispatch, filterVehicle, isServiceCenter]);

  useEffect(() => {
    fetchMaintenance();
  }, [fetchMaintenance]);

  useEffect(() => {
    if (socket && user?.id) {
      socket.emit('join-user', user.id);
      if (String(user?.role || '').toUpperCase() === 'ADMIN') socket.emit('join-admin');
      socket.on('maintenance-update', () => {
        fetchMaintenance();
      });
      return () => socket.off('maintenance-update');
    }
  }, [socket, user, fetchMaintenance]);

  const formatDate = (date) => {
    if (!date) return 'No date available';
    return new Date(date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const getStatusColor = (status) => {
    switch (status?.toLowerCase()) {
      case 'pending':
        return { bg: '#fef3c7', text: '#92400e' };
      case 'approved':
      case 'accepted':
        return { bg: '#d1fae5', text: '#065f46' };
      case 'completed':
        return { bg: '#e0e7ff', text: '#3730a3' };
      case 'cancelled':
      case 'rejected':
        return { bg: '#fee2e2', text: '#7f1d1d' };
      default:
        return { bg: '#f3f4f6', text: '#374151' };
    }
  };

  const openLogModal = (schedule) => {
    setSelectedSchedule(schedule);
    setLogForm({
      cost: schedule.estimated_cost || schedule.price || '',
      mileage: schedule.mileage || '',
      service_date: new Date().toISOString().split('T')[0],
      notes: schedule.description || schedule.notes || '',
      invoice_url: '',
      service_type: schedule.service_name || schedule.service_type || schedule.title || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleLogSubmit = async (e) => {
    e.preventDefault();
    if (!selectedSchedule) return;
    setLogSubmitting(true);
    try {
      const vId = selectedSchedule.vehicle_id || (typeof selectedSchedule.vehicle === 'object' ? selectedSchedule.vehicle?.id : null);
      if (!vId) {
        throw new Error('Vehicle ID is required to log a service record');
      }

      await maintenanceAPI.complete(selectedSchedule.id, {
        service_date: logForm.service_date,
        performed_date: logForm.service_date,
        service_mileage: Number(logForm.mileage) || 0,
        mileage: Number(logForm.mileage) || 0,
        cost: Number(logForm.cost) || 0,
        service_type: logForm.service_type || 'Scheduled Maintenance',
        notes: logForm.notes,
        invoice_url: logForm.invoice_url
      });

      alert('Service record logged and maintenance marked as completed successfully!');
      setLogModalOpen(false);
      setSelectedSchedule(null);
      fetchMaintenance();
    } catch (err) {
      alert(err.response?.data?.message || err.response?.data?.error || 'Failed to complete maintenance record.');
    } finally {
      setLogSubmitting(false);
    }
  };

  useEffect(() => {
    const vParam = searchParams.get('view');
    if (vParam === 'calendar' || vParam === 'list') {
      setViewType(vParam);
    }
  }, [searchParams]);

  if (isLoading && !maintenance.length) return <Loader fullScreen />;

  return (
    <div className="maintenance-page animate-fade-up">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Maintenance & Booking Calendar</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">Track due services, schedule workshop appointments, and manage reservations on a unified calendar or list view.</p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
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
              <span>Schedules List</span>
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
              <span>Booking Calendar</span>
            </button>
          </div>
        </div>
      </div>

      {viewType === 'calendar' ? (
        <BookingCalendar
          schedules={maintenance}
          mode={isServiceCenter ? 'workshop' : 'owner'}
          onRespond={isServiceCenter ? async (id, action, extra) => {
            await maintenanceAPI.respond(id, { action, ...extra });
            fetchMaintenance();
          } : null}
          onReschedule={async (schedule, newDate, extra) => {
            await maintenanceAPI.update(schedule.id, {
              scheduled_date: newDate,
              next_service_date: newDate,
              notes: extra?.notes ? `${schedule.notes || ''}\nRescheduled to: ${newDate}` : schedule.notes
            });
            fetchMaintenance();
          }}
          onLogService={openLogModal}
          onNewSchedule={(date) => navigate(`/dashboard/maintenance/new?date=${date}`)}
        />
      ) : (
        <>
          <Card className="dashboard-card animate-fade-up" style={{ animationDelay: '80ms', marginBottom: '1rem' }}>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              {isOwner && user?.id && userVehicles.length > 0 && (
                <select
                  value={filterVehicle}
                  onChange={(e) => setFilterVehicle(e.target.value)}
                  className="input-field"
                  style={{ maxWidth: '260px' }}
                >
                  <option value="">All My Vehicles</option>
                  {userVehicles.map(v => (
                    <option key={v.id} value={v.id}>{v.make} {v.model}</option>
                  ))}
                </select>
              )}
              <Link to="/dashboard/maintenance/new">
                <Button>+ New Schedule</Button>
              </Link>
              {isServiceCenter && (
                <Link to="/dashboard/maintenance/assigned" style={{ marginLeft: 'auto' }}>
                  <Button variant="secondary">View Assigned Schedules</Button>
                </Link>
              )}
            </div>
          </Card>

          {error && <div className="error-message">{error}</div>}

          {maintenance.length === 0 ? (
            <Card><p>No maintenance schedules found.</p></Card>
          ) : (
            <Card className="dashboard-card animate-fade-up" style={{ animationDelay: '120ms', padding: 0, overflow: 'hidden' }}>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead style={{ background: 'var(--bg-secondary, #f8fafc)' }}>
                  <tr>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Vehicle</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Service Type</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Distance & Fee</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Due Date</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Status</th>
                    <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)', fontWeight: 600, fontSize: '0.85rem', textTransform: 'uppercase' }}>Actions</th>
                  </tr>
                </thead>
                
                <tbody>
                  {maintenance.map(s => {
                    const statusColor = getStatusColor(s.status);
                    const dueDate = s.next_service_date || s.next_due_date;
                    const statusNorm = String(s.status || '').toLowerCase();
                    const isApprovedOrAccepted = statusNorm === 'approved' || statusNorm === 'accepted';
                    const hasDist = s.distance_km != null;
                    const hasCharge = s.service_charge != null;

                    return (
                      <tr key={s.id} style={{ borderBottom: '1px solid var(--bg-tertiary, #e9ecef)' }}>
                        <td style={{ padding: '12px', color: 'var(--text-primary, #212529)', fontWeight: 600 }}>
                          {getVehicleName(s)}
                        </td>
                        <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>
                          <div className="font-semibold text-xs text-slate-900">
                            {formatServiceType(s.service_name || s.service_type || s.title)}
                          </div>
                          {(s.assigned_center_name || s.service_center_name) && (
                            <div className="text-[11px] text-blue-600 flex items-center gap-1 mt-0.5">
                              <Building2 className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[190px]">{s.assigned_center_name || s.service_center_name}</span>
                            </div>
                          )}
                        </td>
                        <td style={{ padding: '12px', color: 'var(--text-primary, #212529)', fontSize: '0.875rem' }}>
                          {hasDist || hasCharge ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              {hasDist && (
                                <span style={{ fontWeight: 600, color: '#2563eb' }}>
                                  {Number(s.distance_km).toFixed(1)} km
                                </span>
                              )}
                              {hasCharge && (
                                <span style={{ fontSize: '11px', color: s.service_charge == 0 ? '#16a34a' : '#475569', fontWeight: 600 }}>
                                  {s.service_charge == 0 ? 'FREE' : `PKR ${Number(s.service_charge).toLocaleString()}`}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span style={{ color: '#94a3b8' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>
                          {formatDate(dueDate)}
                        </td>
                        <td style={{ padding: '12px' }}>
                          <span className="text-xs font-semibold" style={{ color: statusColor.text }}>
                            · {(s.status || 'pending').toUpperCase()}
                          </span>
                        </td>
                        <td style={{ padding: '12px' }}>
                          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <Link to={`/dashboard/maintenance/${s.id}`}>
                              <Button size="sm" variant="secondary">View</Button>
                            </Link>
                            {isApprovedOrAccepted && (
                              <Button
                                size="sm"
                                variant="primary"
                                onClick={() => openLogModal(s)}
                                style={{ whiteSpace: 'nowrap' }}
                              >
                                Log to Service Record
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            </Card>
          )}
        </>
      )}

      <Modal
        isOpen={logModalOpen}
        onClose={() => !logSubmitting && setLogModalOpen(false)}
        title="Log Approved Maintenance to Service Record"
        size="md"
      >
        <form onSubmit={handleLogSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Logging this will create an official, verified service record with cost and invoice details, and mark the maintenance schedule as completed.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Service Type</label>
              <input
                type="text"
                className="input-field"
                value={logForm.service_type}
                onChange={(e) => setLogForm({ ...logForm, service_type: e.target.value })}
                required
              />
            </div>
            <div className="form-group">
              <label>Service Date</label>
              <input
                type="date"
                className="input-field"
                value={logForm.service_date}
                onChange={(e) => setLogForm({ ...logForm, service_date: e.target.value })}
                required
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
            <div className="form-group">
              <label>Service Cost / Price (PKR)</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 8500"
                value={logForm.cost}
                onChange={(e) => setLogForm({ ...logForm, cost: e.target.value })}
                required
                min="0"
              />
            </div>
            <div className="form-group">
              <label>Vehicle Mileage (km)</label>
              <input
                type="number"
                className="input-field"
                placeholder="e.g. 45000"
                value={logForm.mileage}
                onChange={(e) => setLogForm({ ...logForm, mileage: e.target.value })}
                required
                min="0"
              />
            </div>
          </div>

          <div className="form-group">
            <label>Invoice URL / Reference (Optional)</label>
            <input
              type="text"
              className="input-field"
              placeholder="e.g. https://... or INV-2026-001"
              value={logForm.invoice_url}
              onChange={(e) => setLogForm({ ...logForm, invoice_url: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Work Performed & Notes</label>
            <textarea
              className="input-field"
              rows={3}
              placeholder="Describe parts replaced, oil grade used, inspection outcomes..."
              value={logForm.notes}
              onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLogModalOpen(false)}
              disabled={logSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={logSubmitting}
            >
              {logSubmitting ? 'Saving Record...' : 'Confirm & Log Record'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default Maintenance;