import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../../../hooks/useAuth';
import { useSocket } from '../../../hooks/useSocket';
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { servicesAPI } from '../../services/servicesAPI';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';

export default function MaintenanceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { socket } = useSocket();
  const [schedule, setSchedule] = useState(null);
  const [vehicle, setVehicle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  // Complete & Log modal state
  const [logModalOpen, setLogModalOpen] = useState(false);
  const [logForm, setLogForm] = useState({
    cost: '',
    mileage: '',
    service_date: new Date().toISOString().split('T')[0],
    notes: '',
    invoice_url: '',
    service_type: ''
  });

  const formatServiceType = (type) => {
    if (!type) return 'Unknown Service';
    if (type.includes('_')) {
      return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return type;
  };

  const getStatusStyle = (status) => {
    const norm = String(status || '').toLowerCase();
    switch (norm) {
      case 'approved':
      case 'accepted':
        return { bg: '#d1fae5', text: '#065f46', label: 'APPROVED' };
      case 'completed':
        return { bg: '#e0e7ff', text: '#3730a3', label: 'COMPLETED' };
      case 'cancelled':
      case 'rejected':
        return { bg: '#fee2e2', text: '#7f1d1d', label: norm.toUpperCase() };
      case 'pending':
      default:
        return { bg: '#fed7aa', text: '#92400e', label: 'PENDING' };
    }
  };

  useEffect(() => {
    if (socket && user) {
      socket.emit('join-user', user.id);
      socket.on('maintenance-update', (data) => {
        if (data.schedule?.id === id) setSchedule(data.schedule);
      });
      return () => socket.off('maintenance-update');
    }
  }, [socket, user, id]);

  const loadData = useCallback(async () => {
    try {
      const s = await maintenanceAPI.getById(id);
      setSchedule(s);
      try {
        const v = await vehiclesAPI.getById(s.vehicle_id);
        setVehicle(v);
      } catch { /* Vehicle fetch error */ }
    } catch { /* Maintenance details fetch error */ }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleApprove = async () => {
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { action: 'accept' });
      setSchedule(updated.schedule || updated);
    } catch (err) { alert(err.response?.data?.message || "Approval failed"); }
    setActionLoading(false);
  };

  const handleReject = async () => {
    if (!window.confirm("Reject this maintenance request?")) return;
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { action: 'reject' });
      setSchedule(updated.schedule || updated);
    } catch (err) { alert(err.response?.data?.message || "Reject failed"); }
    setActionLoading(false);
  };

  const handleReschedule = async () => {
    const proposed = window.prompt('Enter proposed new date (YYYY-MM-DD or ISO):');
    if (!proposed) return;
    setActionLoading(true);
    try {
      const updated = await maintenanceAPI.respond(id, { action: 'reschedule', proposed_date: proposed });
      setSchedule(updated.schedule || updated);
    } catch (err) { alert(err.response?.data?.message || "Reschedule failed"); }
    setActionLoading(false);
  };

  const handleCancel = async () => {
    if (!window.confirm("Cancel this maintenance request?")) return;
    setActionLoading(true);
    try {
      await maintenanceAPI.delete(id);
      navigate('/dashboard/maintenance');
    } catch (err) { alert(err.response?.data?.message || "Cancel failed"); }
    setActionLoading(false);
  };

  const openCompleteModal = () => {
    setLogForm({
      cost: schedule.estimated_cost || schedule.price || '',
      mileage: schedule.mileage || vehicle?.mileage || '',
      service_date: new Date().toISOString().split('T')[0],
      notes: schedule.description || schedule.notes || '',
      invoice_url: '',
      service_type: schedule.service_name || schedule.service_type || schedule.title || 'Scheduled Maintenance'
    });
    setLogModalOpen(true);
  };

  const handleCompleteSubmit = async (e) => {
    e.preventDefault();
    setActionLoading(true);
    try {
      const vId = schedule.vehicle_id || (typeof schedule.vehicle === 'object' ? schedule.vehicle?.id : null);
      if (vId) {
        await servicesAPI.create(vId, {
          service_type: logForm.service_type || 'Scheduled Maintenance',
          cost: Number(logForm.cost) || 0,
          mileage: Number(logForm.mileage) || 0,
          service_date: logForm.service_date,
          notes: logForm.notes,
          invoice_url: logForm.invoice_url,
          service_center_id: schedule.service_center_id || undefined,
          service_id: schedule.service_id || undefined
        });
      }

      const updated = await maintenanceAPI.complete(id, {
        performed_date: logForm.service_date,
        cost: Number(logForm.cost) || 0
      });
      setSchedule(updated.schedule || updated);
      setLogModalOpen(false);
      alert('Maintenance completed and logged as an official service record!');
    } catch (err) {
      alert(err.response?.data?.message || "Completion failed");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <Loader />;
  if (!schedule) return <div>Schedule not found.</div>;

  const isOwner = user?.role === 'OWNER' || (vehicle && vehicle.owner_id === user?.id);
  const isService = ['SERVICE_CENTER', 'SERVICE'].includes(String(user?.role || '').toUpperCase());
  const statusNorm = String(schedule.status || '').toLowerCase();
  const canRespond = isService && statusNorm === 'pending';
  const canComplete = (isOwner || isService) && (statusNorm === 'approved' || statusNorm === 'accepted');

  const dueDate = schedule.next_service_date || schedule.next_due_date;
  const statusStyle = getStatusStyle(schedule.status);

  return (
    <div style={{ maxWidth: '600px', margin: '0 auto' }}>
      <h1>Maintenance Schedule</h1>
      <Card>
        <p><strong>Vehicle:</strong> {vehicle ? `${vehicle.make} ${vehicle.model}` : (schedule.vehicle_name || 'Vehicle info unavailable')}</p>
        <p><strong>Service Type:</strong> {formatServiceType(schedule.service_name || schedule.service_type || schedule.title)}</p>
        <p><strong>Due Date:</strong> {dueDate ? new Date(dueDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No due date set'}</p>
        <p><strong>Status:</strong> 
          <span style={{
            display: 'inline-block',
            marginLeft: '0.5rem',
            padding: '2px 8px',
            borderRadius: '20px',
            fontSize: '12px',
            background: statusStyle.bg,
            color: statusStyle.text
          }}>{statusStyle.label}</span>
        </p>
        <p><strong>Notes:</strong> {schedule.description || schedule.notes || '—'}</p>
        
        <div style={{ display: 'flex', gap: '1rem', marginTop: '1rem', flexWrap: 'wrap' }}>
          {canRespond && (
            <>
              <Button onClick={handleApprove} disabled={actionLoading} variant="primary">✅ Accept</Button>
              <Button onClick={handleReject} disabled={actionLoading} variant="danger">❌ Reject</Button>
              <Button onClick={handleReschedule} disabled={actionLoading} variant="secondary">🗓️ Reschedule</Button>
            </>
          )}
          {canComplete && (
            <Button onClick={openCompleteModal} disabled={actionLoading} variant="primary">🔧 Log as Completed Service</Button>
          )}
          {(isOwner || isService) && schedule.status !== 'COMPLETED' && (
            <Button onClick={handleCancel} disabled={actionLoading} variant="danger">❌ Cancel Request</Button>
          )}
          <Button onClick={() => navigate(-1)} variant="secondary">← Back</Button>
        </div>
      </Card>

      {/* Log as Completed Service Modal */}
      <Modal
        isOpen={logModalOpen}
        onClose={() => !actionLoading && setLogModalOpen(false)}
        title="Complete & Log to Service Records"
        size="md"
      >
        <form onSubmit={handleCompleteSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)' }}>
            Enter the final service details to save this record into the permanent vehicle history log.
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
              <label>Current Mileage (km)</label>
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
              placeholder="e.g. INV-2026-99"
              value={logForm.invoice_url}
              onChange={(e) => setLogForm({ ...logForm, invoice_url: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Work Performed & Notes</label>
            <textarea
              className="input-field"
              rows={3}
              placeholder="Describe work completed, diagnostics, and repairs..."
              value={logForm.notes}
              onChange={(e) => setLogForm({ ...logForm, notes: e.target.value })}
            />
          </div>

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.75rem', marginTop: '0.5rem' }}>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setLogModalOpen(false)}
              disabled={actionLoading}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={actionLoading}
            >
              {actionLoading ? 'Saving...' : 'Save & Complete'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}