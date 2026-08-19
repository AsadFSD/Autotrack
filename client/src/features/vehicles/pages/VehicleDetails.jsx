import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, Link } from 'react-router-dom';
import { FaEdit, FaArrowLeft, FaPlus, FaWrench, FaExchangeAlt } from 'react-icons/fa';
import { vehiclesAPI } from '../vehiclesAPI';
import { servicesAPI } from '../../services/servicesAPI';
import TransferModal from '../components/TransferModal';
import OwnershipHistory from '../components/OwnershipHistory';
import { fetchVehicleByIdStart, fetchVehicleByIdSuccess, fetchVehicleByIdFailure } from '../vehiclesSlice';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';

const VehicleDetails = () => {
  const { id } = useParams();
  const dispatch = useDispatch();
  const { currentVehicle, isLoading, error } = useSelector((state) => state.vehicles);
  const { user } = useSelector((state) => state.auth);
  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [componentError, setComponentError] = useState(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState('');

  const fetchVehicle = useCallback(async () => {
    try {
      dispatch(fetchVehicleByIdStart()); setComponentError(null);
      const data = await vehiclesAPI.getById(id);
      if (!data) dispatch(fetchVehicleByIdFailure('Vehicle not found'));
      else dispatch(fetchVehicleByIdSuccess(data));
    } catch (err) {
      let errorMsg = 'Failed to fetch vehicle';
      if (err.response?.status === 404) errorMsg = 'Vehicle not found (404)';
      else if (err.response?.status === 403) errorMsg = 'You do not have permission to view this vehicle';
      else if (err.response?.data?.error) errorMsg = err.response.data.error;
      else if (err.response?.data?.message) errorMsg = err.response.data.message;
      else if (err.message) errorMsg = err.message;
      dispatch(fetchVehicleByIdFailure(errorMsg));
    }
  }, [dispatch, id]);

  const fetchServices = useCallback(async () => {
    setServicesLoading(true);
    try {
      const data = await servicesAPI.getByVehicle(id);
      setServices(data || []);
    } catch (err) { setServices([]); }
    finally { setServicesLoading(false); }
  }, [id]);

  useEffect(() => {
    if (!id) { setComponentError('Invalid vehicle ID'); return; }
    fetchVehicle(); fetchServices();
  }, [id, fetchVehicle, fetchServices]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(amount || 0);
  };

  if (componentError) {
    return (
      <div className="vehicle-details-page">
        <Link to="/dashboard/vehicles"><Button variant="secondary"><FaArrowLeft /> Back to Vehicles</Button></Link>
        <Card style={{ marginTop: '1rem', padding: '2rem', textAlign: 'center' }}>
          {/* ✅ FIX: Replaced #d32f2f with var(--error) */}
          <div style={{ color: 'var(--error, #d32f2f)', fontSize: '1.2rem', marginBottom: '1rem' }}>⚠️ Component Error</div>
          <p style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{componentError}</p>
        </Card>
      </div>
    );
  }

  if (isLoading) return <Loader fullScreen />;
  
  if (error) {
    return (
      <div className="vehicle-details-page">
        <Link to="/dashboard/vehicles"><Button variant="secondary"><FaArrowLeft /> Back to Vehicles</Button></Link>
        <Card style={{ marginTop: '1rem', padding: '2rem', textAlign: 'center' }}>
          <div style={{ color: 'var(--error, #d32f2f)', fontSize: '1.2rem', marginBottom: '1rem' }}>⚠️ Error</div>
          <p style={{ fontSize: '1.1rem', marginBottom: '1rem' }}>{error}</p>
          <p style={{ color: 'var(--text-secondary, #666)' }}>The vehicle could not be loaded. It may not exist or you may not have permission to view it.</p>
        </Card>
      </div>
    );
  }
  
  if (!currentVehicle) {
    return (
      <div className="vehicle-details-page">
        <Link to="/dashboard/vehicles"><Button variant="secondary"><FaArrowLeft /> Back to Vehicles</Button></Link>
        <Card style={{ marginTop: '1rem', padding: '2rem', textAlign: 'center' }}><p style={{ fontSize: '1.1rem' }}>Vehicle not found</p></Card>
      </div>
    );
  }

  const userRole = String(user?.role || '').toUpperCase();
  const canManageVehicles = ['ADMIN', 'SERVICE'].includes(userRole);

  return (
    <div className="vehicle-details-page">
      <div className="details-header">
        <Link to="/dashboard/vehicles"><Button variant="secondary"><FaArrowLeft /> Back to Vehicles</Button></Link>
        <div style={{ display: 'flex', gap: '1rem' }}>
          {canManageVehicles && <Link to={`/dashboard/vehicles/${id}/edit`}><Button variant="primary"><FaEdit /> Edit Vehicle</Button></Link>}
          {(String(currentVehicle.current_owner_id || currentVehicle.owner_id) === String(user?.id) || userRole === 'ADMIN') && (
            <Button variant="info" onClick={() => setShowTransferModal(true)}><FaExchangeAlt /> Transfer Vehicle</Button>
          )}
          {canManageVehicles && <Link to={`/dashboard/vehicles/${id}/services/new`}><Button variant="success"><FaPlus /> Add Service Record</Button></Link>}
        </div>
      </div>

      {showTransferModal && <TransferModal vehicle={currentVehicle} onClose={() => setShowTransferModal(false)} onSuccess={() => { setTransferSuccess('Vehicle transfer initiated successfully!'); setTimeout(() => setTransferSuccess(''), 3000); }} />}

      {transferSuccess && (
        // ✅ FIX: Replaced hardcoded success colors with CSS variables
        <Card style={{ marginBottom: '1rem', padding: '1rem', background: 'var(--success-bg, #d4edda)', color: 'var(--success-text, #155724)', border: '1px solid var(--success-border, #c3e6cb)' }}>
          {transferSuccess}
        </Card>
      )}

      <Card className="vehicle-details-card">
        <h2>{currentVehicle.make || 'Unknown'} {currentVehicle.model || 'Unknown'} ({currentVehicle.year || 'Unknown'})</h2>
        <div className="details-grid">
          <div className="detail-item"><span className="detail-label">License Plate:</span><span className="detail-value">{currentVehicle.license_plate || 'Not specified'}</span></div>
          <div className="detail-item"><span className="detail-label">VIN:</span><span className="detail-value">{currentVehicle.vin || 'Unavailable'}</span></div>
          <div className="detail-item"><span className="detail-label">Engine Type:</span><span className="detail-value">{currentVehicle.engine_type || 'Not specified'}</span></div>
          <div className="detail-item"><span className="detail-label">Current Mileage:</span><span className="detail-value">{currentVehicle.mileage ? currentVehicle.mileage.toLocaleString() : '0'} km</span></div>
          <div className="detail-item"><span className="detail-label">Registration Date:</span><span className="detail-value">{currentVehicle.created_at ? new Date(currentVehicle.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : 'No date available'}</span></div>
        </div>
      </Card>

      <Card className="service-history-section">
        <div className="card-header">
          <h3><FaWrench /> Service History</h3>
          {canManageVehicles && <Link to={`/dashboard/vehicles/${id}/services/new`} className="view-all">Add Service <FaPlus /></Link>}
        </div>
        
        {servicesLoading ? <Loader size="sm" /> : services.length === 0 ? (
          <p className="placeholder">No service records yet. Click "Add Service" to record the first service.</p>
        ) : (
          <div className="services-table-container">
            {/* ✅ FIX: Added inline CSS variables to the table so it NEVER breaks in dark mode */}
            <table className="at-table" style={{ width: '100%', borderCollapse: 'collapse', background: 'var(--bg-primary, #fff)', color: 'var(--text-primary, #212529)' }}>
              <thead style={{ background: 'var(--bg-secondary, #f8fafc)' }}>
                <tr>
                  <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)' }}>Service Type</th>
                  <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)' }}>Mileage</th>
                  <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)' }}>Cost</th>
                  <th style={{ padding: '12px', textAlign: 'left', color: 'var(--text-secondary, #6c757d)' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map(service => (
                  <tr key={service.id} style={{ borderBottom: '1px solid var(--border-color, #e9ecef)' }}>
                    <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>{new Date(service.service_date || service.created_at || service.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                    {/* ✅ FIX: Format snake_case service types (e.g. oil_change -> Oil Change) */}
                    <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>
                      {service.service_type ? service.service_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Unknown'}
                    </td>
                    <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>{service.mileage?.toLocaleString()} km</td>
                    <td style={{ padding: '12px', color: 'var(--text-primary, #212529)' }}>{formatCurrency(service.cost)}</td>
                    <td style={{ padding: '12px' }}>
                      <Link to={`/dashboard/services/${service.id}`}><Button size="sm" variant="secondary">View</Button></Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card><OwnershipHistory vehicleId={id} /></Card>
    </div>
  );
};

export default VehicleDetails;