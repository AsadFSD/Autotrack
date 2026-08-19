import React, { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { servicesAPI } from '../servicesAPI';
import { useAuth } from '../../../hooks/useAuth';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Input from '../../../components/common/Input';
import Modal from '../../../components/common/Modal'; // ✅ Use existing Modal component

export default function ServiceDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [service, setService] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [editError, setEditError] = useState(null);
  const [editFormData, setEditFormData] = useState({
    service_type: '',
    description: '',
    mileage: '',
    cost: '',
    parts_replaced: '',
  });

  const fetchService = useCallback(async () => {
    setLoading(true);
    try {
      const data = await servicesAPI.getById(id);
      setService(data);
      setEditFormData({
        service_type: data.service_type || '',
        description: data.description || data.notes || '',
        mileage: data.mileage || '',
        cost: data.cost || '',
        parts_replaced: data.parts_replaced || '',
      });
    } catch (err) {
      console.error('Failed to fetch service:', err);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchService();
  }, [fetchService]);

  const canEditDelete = () => {
    if (!user) return false;
    // ✅ Normalized role check
    return String(user.role).toUpperCase() === 'ADMIN' || user.id === service?.created_by;
  };

  const handleEditChange = (e) => {
    const { name, value } = e.target;
    setEditFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSaveEdit = async () => {
    setIsSubmitting(true);
    setEditError(null);
    try {
      const updated = await servicesAPI.update(id, editFormData);
      setService(updated);
      setShowEditModal(false);
    } catch (err) {
      setEditError(err.response?.data?.error || 'Failed to update service');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    setIsSubmitting(true);
    try {
      await servicesAPI.delete(id);
      if (service?.vehicle?.id) {
        navigate(`/dashboard/vehicles/${service.vehicle.id}/services`);
      } else {
        navigate('/dashboard/services');
      }
    } catch (err) {
      setEditError(err.response?.data?.error || 'Failed to delete service');
      setShowDeleteConfirm(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) return <Loader />;
  if (!service) return <div>Service record not found.</div>;
  
  const assignedMembers = Array.isArray(service.assigned_members) ? service.assigned_members : [];

  const goBack = () => {
    if (service.vehicle?.id) {
      navigate(`/dashboard/vehicles/${service.vehicle.id}/services`);
    } else {
      navigate('/dashboard/services');
    }
  };

  return (
    <div>
      <h1>Service Details</h1>
      <Card>
        <p><strong>Vehicle:</strong> {service.vehicle?.make} {service.vehicle?.model} {service.vehicle?.year ? `(${service.vehicle.year})` : ''}</p>
        <p><strong>Service Type:</strong> {service.service_type}</p>
        <p><strong>Date:</strong> {new Date(service.service_date || service.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        <p><strong>Mileage:</strong> {service.mileage?.toLocaleString() || 'Not recorded'} km</p>
        <p><strong>Cost:</strong> {service.cost ? `PKR ${service.cost?.toLocaleString()}` : 'Not recorded'}</p>
        <p><strong>Description:</strong> {service.description || service.notes || 'No description provided'}</p>
        <p><strong>Service Center:</strong> {service.service_center_name || 'Unknown service center'} ({service.branch_city || 'Unknown city'})</p>
        <p><strong>Assigned Members:</strong> {assignedMembers.length ? assignedMembers.map((m) => `${m.member_name || 'Unknown'} (${m.role || 'technician'})`).join(', ') : 'No assigned technician'}</p>
        <p><strong>Parts Replaced:</strong> {service.parts_replaced || '—'}</p>
        
        <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
          <Button onClick={goBack}>Back to Services</Button>
          {canEditDelete() && (
            <>
              <Button onClick={() => setShowEditModal(true)} variant="secondary">Edit</Button>
              <Button onClick={() => setShowDeleteConfirm(true)} variant="danger">Delete</Button>
            </>
          )}
        </div>
      </Card>

      {/* ✅ Replaced inline styles with the Modal component */}
      {showEditModal && (
        <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Edit Service Record">
          {editError && <div className="error-message">{editError}</div>}
          <Input label="Service Type" name="service_type" value={editFormData.service_type} onChange={handleEditChange} />
          <Input label="Description/Notes" name="description" value={editFormData.description} onChange={handleEditChange} />
          <Input label="Mileage (km)" name="mileage" type="number" value={editFormData.mileage} onChange={handleEditChange} />
          <Input label="Cost (PKR)" name="cost" type="number" value={editFormData.cost} onChange={handleEditChange} />
          <Input label="Parts Replaced" name="parts_replaced" value={editFormData.parts_replaced} onChange={handleEditChange} />
          <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
            <Button onClick={handleSaveEdit} disabled={isSubmitting}>{isSubmitting ? 'Saving...' : 'Save Changes'}</Button>
            <Button onClick={() => setShowEditModal(false)} disabled={isSubmitting} variant="secondary">Cancel</Button>
          </div>
        </Modal>
      )}

      {showDeleteConfirm && (
        <Modal isOpen={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} title="Delete Service Record?" size="sm">
          <p>Are you sure you want to delete this service record? This action cannot be undone.</p>
          <div style={{ marginTop: '20px', display: 'flex', gap: '10px' }}>
            <Button onClick={handleDelete} disabled={isSubmitting} variant="danger">{isSubmitting ? 'Deleting...' : 'Yes, Delete'}</Button>
            <Button onClick={() => setShowDeleteConfirm(false)} disabled={isSubmitting} variant="secondary">Cancel</Button>
          </div>
        </Modal>
      )}
    </div>
  );
}