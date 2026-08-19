import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
// ✅ Combined useParams to avoid duplicate calls
import { useNavigate, useParams, Link } from 'react-router-dom'; 
import { servicesAPI } from '../servicesAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import { useAuth } from '../../../hooks/useAuth';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import {
  createServiceStart, createServiceSuccess, createServiceFailure,
  updateServiceStart, updateServiceSuccess, updateServiceFailure,
  fetchServiceByIdStart, fetchServiceByIdSuccess, fetchServiceByIdFailure,
  clearError,
} from '../servicesSlice';
import { fetchVehiclesStart, fetchVehiclesSuccess, fetchVehiclesFailure } from '../../vehicles/vehiclesSlice';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';

const ServiceForm = () => {
  const { id, vehicleId } = useParams(); // ✅ Fixed duplicate useParams
  const isEditMode = !!id;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentService, isLoading, error } = useSelector((state) => state.services);
  const { vehicles, isLoading: vehiclesLoading } = useSelector((state) => state.vehicles);
  const { user } = useAuth();
  const { selectedCustomer } = useSelectedCustomer();
  
  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicleId || '');
  const [ownerUid, setOwnerUid] = useState('');
  const [ownerInfo, setOwnerInfo] = useState(null);
  const [ownerVehicles, setOwnerVehicles] = useState([]);
  const [ownerSearchError, setOwnerSearchError] = useState('');
  const [ownerSearchLoading, setOwnerSearchLoading] = useState(false);
  
  const [formData, setFormData] = useState({
    service_date: '',
    service_type: '',
    mileage: '',
    cost: '',
    parts_replaced: '',
    technician_notes: '',
    invoice: null,
  });
  const [validationErrors, setValidationErrors] = useState({});

  const fetchService = useCallback(async () => {
    dispatch(fetchServiceByIdStart());
    try {
      const data = await servicesAPI.getById(id);
      dispatch(fetchServiceByIdSuccess(data));
    } catch (err) {
      dispatch(fetchServiceByIdFailure(err.response?.data?.message || 'Failed to fetch service'));
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (vehicles.length === 0 && !vehiclesLoading && !isEditMode && !selectedCustomer && !vehicleId) {
      const fetchVehicles = async () => {
        dispatch(fetchVehiclesStart());
        try {
          const data = await vehiclesAPI.getAll();
          dispatch(fetchVehiclesSuccess(data));
        } catch (err) {
          dispatch(fetchVehiclesFailure(err.response?.data?.message || 'Failed to fetch vehicles'));
        }
      };
      fetchVehicles();
    }
  }, [dispatch, vehicles.length, vehiclesLoading, isEditMode, selectedCustomer, vehicleId]);

  useEffect(() => {
    if (selectedCustomer && !isEditMode && !vehicleId) {
      const loadOwnerVehicles = async () => {
        setOwnerSearchLoading(true);
        try {
          const vehicles = await vehiclesAPI.getByOwner(selectedCustomer.id);
          setOwnerVehicles(vehicles);
          setOwnerInfo(selectedCustomer);
          if (vehicles.length === 1) setSelectedVehicleId(vehicles[0].id);
          if (vehicles.length === 0) setOwnerSearchError('No vehicles found for this customer.');
        } catch (err) {
          setOwnerSearchError(err.response?.data?.message || 'Unable to load vehicles');
        } finally {
          setOwnerSearchLoading(false);
        }
      };
      loadOwnerVehicles();
    }
  }, [selectedCustomer, isEditMode, vehicleId]);

  useEffect(() => {
    if (isEditMode) fetchService();
    return () => { dispatch(clearError()); };
  }, [isEditMode, fetchService, dispatch]);

  useEffect(() => {
    if (isEditMode && currentService) {
      const serviceDate = currentService.service_date || currentService.date;
      const formattedDate = serviceDate ? serviceDate.split('T')[0] : '';
      setFormData({
        service_date: formattedDate,
        service_type: currentService.service_type || '',
        mileage: currentService.mileage || '',
        cost: currentService.cost || '',
        parts_replaced: currentService.parts_replaced || '',
        technician_notes: currentService.technician_notes || '',
        invoice: null,
      });
      setSelectedVehicleId(currentService.vehicle_id || '');
    }
  }, [currentService, isEditMode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (validationErrors[name]) setValidationErrors({ ...validationErrors, [name]: '' });
  };

  const handleFileChange = (e) => setFormData({ ...formData, invoice: e.target.files[0] });
  const handleOwnerUidChange = (e) => {
    setOwnerUid(e.target.value);
    if (ownerSearchError) setOwnerSearchError('');
  };

  const handleSearchOwner = async () => {
    const uid = ownerUid.trim();
    if (!uid) { setOwnerSearchError('Customer UID is required'); return; }

    setOwnerSearchError('');
    setOwnerSearchLoading(true);
    setOwnerInfo(null);
    setOwnerVehicles([]);
    setSelectedVehicleId('');

    try {
      const userData = await usersAPI.getById(uid);
      setOwnerInfo(userData);
      const vehicles = await vehiclesAPI.getByOwner(uid);
      setOwnerVehicles(vehicles);
      if (vehicles.length === 1) setSelectedVehicleId(vehicles[0].id);
      if (vehicles.length === 0) setOwnerSearchError('No vehicles found for this customer UID.');
    } catch (err) {
      setOwnerSearchError(err.response?.data?.message || 'Unable to locate customer');
    } finally {
      setOwnerSearchLoading(false);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!selectedVehicleId) errors.vehicle_id = 'Vehicle is required';
    if (!formData.service_date) errors.service_date = 'Service date is required';
    if (!formData.service_type) errors.service_type = 'Service type is required';
    if (formData.mileage && (isNaN(formData.mileage) || formData.mileage < 0)) errors.mileage = 'Mileage must be a positive number';
    if (formData.cost) {
      const costNum = parseFloat(formData.cost);
      if (isNaN(costNum) || costNum < 0) errors.cost = 'Cost must be a positive number';
    }
    return errors;
  };

  const canSearchByUid = ['admin', 'service_center'].includes(String(user?.role || '').toLowerCase());
  const isOwnerUser = String(user?.role || '').toUpperCase() === 'OWNER';
  const showSearchPanel = !vehicleId && !isEditMode && canSearchByUid && !selectedCustomer;
  
  // ✅ Fixed: Changed > 1 to >= 1 so owners with exactly 1 vehicle can still see/select it
  const showVehicleDropdownForOwner = isOwnerUser && vehicles.length >= 1 && !isEditMode && !vehicleId;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) { setValidationErrors(errors); return; }

    const serviceData = { ...formData, vehicle_id: selectedVehicleId };

    if (isEditMode) {
      dispatch(updateServiceStart());
      try {
        const data = await servicesAPI.update(id, serviceData);
        dispatch(updateServiceSuccess(data));
        if (formData.invoice) await servicesAPI.uploadInvoice(id, formData.invoice);
        navigate(`/dashboard/services/${id}`);
      } catch (err) {
        dispatch(updateServiceFailure(err.response?.data?.message || 'Failed to update service'));
      }
    } else {
      if (!selectedVehicleId) return;
      dispatch(createServiceStart());
      try {
        const data = await servicesAPI.create(selectedVehicleId, serviceData);
        dispatch(createServiceSuccess(data));
        if (formData.invoice) await servicesAPI.uploadInvoice(data.id, formData.invoice);
        navigate('/dashboard/services');
      } catch (err) {
        dispatch(createServiceFailure(err.response?.data?.message || 'Failed to create service'));
      }
    }
  };

  if ((isLoading && isEditMode && !currentService) || vehiclesLoading) return <Loader fullScreen />;

  return (
    <div className="service-form-page">
      <Card>
        <h1>{isEditMode ? 'Edit Service Record' : 'Add Service Record'}</h1>
        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          {showSearchPanel ? (
            <div className="owner-search-panel">
              <div className="form-group owner-uid-row">
                <label>Customer UID</label>
                <div className="owner-uid-search">
                  <Input name="owner_uid" value={ownerUid} onChange={handleOwnerUidChange} placeholder="Paste customer UID here" error={ownerSearchError} />
                  <Button type="button" variant="secondary" onClick={handleSearchOwner} disabled={ownerSearchLoading} style={{ whiteSpace: 'nowrap', marginTop: 'auto' }}>
                    {ownerSearchLoading ? 'Searching...' : 'Search Customer'}
                  </Button>
                </div>
                <p className="help-text">Enter the customer UID to load only their vehicles and service history.</p>
              </div>

              {ownerInfo && (
                <Card className="owner-summary-card">
                  <div className="owner-summary-header">
                    <strong>{ownerInfo.name}</strong>
                    <span>{ownerInfo.email}</span>
                  </div>
                  <div className="owner-summary-meta">
                    <span>Role: {ownerInfo.role || 'Owner'}</span>
                    <span>UID: {ownerInfo.id}</span>
                  </div>
                </Card>
              )}

              {ownerVehicles.length > 0 && (
                <div className="form-group owner-vehicles-panel">
                  <label>Choose Customer Vehicle</label>
                  <div className="vehicle-option-list">
                    {ownerVehicles.map((v) => (
                      <label key={v.id} className={`vehicle-option${selectedVehicleId === v.id ? ' selected' : ''}`}>
                        <input type="radio" name="selected_vehicle" value={v.id} checked={selectedVehicleId === v.id} onChange={() => setSelectedVehicleId(v.id)} />
                        <span>{v.make} {v.model} {v.year ? `(${v.year})` : ''}</span>
                        {v.license_plate && <small>{v.license_plate}</small>}
                      </label>
                    ))}
                  </div>
                  {validationErrors.vehicle_id && <span className="input-error-message">{validationErrors.vehicle_id}</span>}
                </div>
              )}
            </div>
          ) : !vehicleId || showVehicleDropdownForOwner ? (
            <div className="form-group">
              <label>Vehicle</label>
              <select name="vehicle_id" value={selectedVehicleId} onChange={(e) => setSelectedVehicleId(e.target.value)} className="input-field" required>
                <option value="">Select a vehicle</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>{v.make} {v.model} {v.year ? `(${v.year})` : ''} - {v.license_plate || v.vin}</option>
                ))}
              </select>
              {validationErrors.vehicle_id && <span className="input-error-message">{validationErrors.vehicle_id}</span>}
            </div>
          ) : null}

          <Input label="Service Date" type="date" name="service_date" value={formData.service_date} onChange={handleChange} error={validationErrors.service_date} required />
          <Input label="Service Type" name="service_type" value={formData.service_type} onChange={handleChange} error={validationErrors.service_type} placeholder="e.g., Oil Change, Brake Replacement" required />

          <div className="form-row">
            <Input label="Mileage (km)" type="number" name="mileage" value={formData.mileage} onChange={handleChange} error={validationErrors.mileage} />
            <Input label="Cost (PKR)" type="number" step="0.01" name="cost" value={formData.cost} onChange={handleChange} error={validationErrors.cost} />
          </div>

          <Input label="Parts Replaced" name="parts_replaced" value={formData.parts_replaced} onChange={handleChange} placeholder="List parts replaced, if any" />
          <Input label="Technician Notes" name="technician_notes" value={formData.technician_notes} onChange={handleChange} placeholder="Additional notes" />

          <div className="form-group">
            <label>Invoice (PDF/Image)</label>
            <input type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={handleFileChange} />
            {currentService?.invoice_url && (
              <p className="existing-file">Existing invoice: <a href={currentService.invoice_url} target="_blank" rel="noopener noreferrer">View</a></p>
            )}
          </div>

          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={isLoading}>
              {isLoading ? (isEditMode ? 'Updating...' : 'Creating...') : (isEditMode ? 'Update Service' : 'Create Service')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default ServiceForm;