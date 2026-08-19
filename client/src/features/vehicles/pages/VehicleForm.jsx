import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams, useLocation, Navigate, useSearchParams } from 'react-router-dom';
import { vehiclesAPI } from '../vehiclesAPI';
import {
  createVehicleStart, createVehicleSuccess, createVehicleFailure,
  updateVehicleStart, updateVehicleSuccess, updateVehicleFailure,
  fetchVehicleByIdStart, fetchVehicleByIdSuccess, fetchVehicleByIdFailure,
  clearError,
} from '../vehiclesSlice';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import { getFullName } from '../../../utils/nameUtils';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';

const VehicleForm = () => {
  const { id } = useParams();
  const isEditMode = !!id;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { selectedCustomer } = useSelectedCustomer();
  const { currentVehicle, isLoading, error } = useSelector((state) => state.vehicles);
  const { user } = useSelector((state) => state.auth);

  const userRole = String(user?.role || '').toLowerCase();
  const canCreate = ['admin', 'service'].includes(userRole);

  const prefilledOwnerId = location.state?.owner_id || searchParams.get('uid') || selectedCustomer?.id || null;
  const prefilledOwnerName = location.state?.owner_name || (selectedCustomer ? getFullName(selectedCustomer) : null);

  const [formData, setFormData] = useState({
    make: '', model: '', year: '', license_plate: '', vin: '', engine_type: '', mileage: '',
  });
  
  const [ownerUid, setOwnerUid] = useState(prefilledOwnerId || '');
  const [validationErrors, setValidationErrors] = useState({});

  const fetchVehicle = useCallback(async () => {
    dispatch(fetchVehicleByIdStart());
    try {
      const data = await vehiclesAPI.getById(id);
      dispatch(fetchVehicleByIdSuccess(data));
    } catch (err) {
      dispatch(fetchVehicleByIdFailure(err.response?.data?.message || 'Failed to fetch vehicle'));
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (isEditMode) fetchVehicle();
    return () => { dispatch(clearError()); };
  }, [isEditMode, fetchVehicle, dispatch]);

  useEffect(() => {
    if (isEditMode && currentVehicle) {
      setFormData({
        make: currentVehicle.make || '', model: currentVehicle.model || '',
        year: currentVehicle.year || '', license_plate: currentVehicle.license_plate || '',
        vin: currentVehicle.vin || '', engine_type: currentVehicle.engine_type || '',
        mileage: currentVehicle.mileage || '',
      });
    }
  }, [currentVehicle, isEditMode]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (validationErrors[e.target.name]) setValidationErrors({ ...validationErrors, [e.target.name]: '' });
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.make.trim()) errors.make = 'Make is required';
    if (!formData.model.trim()) errors.model = 'Model is required';
    
    // ✅ FIX: Safely parse year to integer before validation
    const yearNum = parseInt(formData.year, 10);
    if (!formData.year) {
      errors.year = 'Year is required';
    } else if (isNaN(yearNum) || yearNum < 1900 || yearNum > new Date().getFullYear() + 1) {
      errors.year = `Year must be between 1900 and ${new Date().getFullYear() + 1}`;
    }

    if (formData.mileage && (isNaN(formData.mileage) || parseFloat(formData.mileage) < 0)) {
      errors.mileage = 'Mileage must be a positive number';
    }
    
    if (user?.role && ['admin', 'service'].includes(String(user.role).toLowerCase())) {
      if (!ownerUid.trim()) errors.ownerUid = 'Owner UID is required';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) { setValidationErrors(errors); return; }

    if (isEditMode) {
      dispatch(updateVehicleStart());
      try {
        const data = await vehiclesAPI.update(id, formData);
        dispatch(updateVehicleSuccess(data));
        navigate(`/dashboard/vehicles/${id}`);
      } catch (err) {
        dispatch(updateVehicleFailure(err.response?.data?.error || err.response?.data?.message || 'Failed to update vehicle'));
      }
    } else {
      dispatch(createVehicleStart());
      try {
        const dataToSubmit = { ...formData };
        if (ownerUid) dataToSubmit.owner_id = ownerUid;
        
        const data = await vehiclesAPI.create(dataToSubmit);
        dispatch(createVehicleSuccess(data));
        navigate('/dashboard/vehicles');
      } catch (err) {
        const message = err.response?.data?.error || err.response?.data?.message || 'Failed to create vehicle';
        if (message.includes('VIN already exists')) {
          setValidationErrors({ vin: 'This VIN already exists. Please enter a different VIN.' });
          dispatch(createVehicleFailure('VIN already exists'));
        } else {
          dispatch(createVehicleFailure(message));
        }
      }
    }
  };

  if (isLoading && isEditMode && !currentVehicle) return <Loader fullScreen />;
  if (!isEditMode && !canCreate) return <Navigate to="/dashboard/vehicles" replace />;

  return (
    <div className="vehicle-form-page">
      <Card>
        <h1>{isEditMode ? 'Edit Vehicle' : 'Add New Vehicle'}</h1>
        <p>Enter the details of your vehicle below.</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-row">
            <Input label="Make" name="make" value={formData.make} onChange={handleChange} error={validationErrors.make} required />
            <Input label="Model" name="model" value={formData.model} onChange={handleChange} error={validationErrors.model} required />
          </div>

          <div className="form-row">
            <Input label="Year" type="number" name="year" value={formData.year} onChange={handleChange} error={validationErrors.year} required />
            <Input label="License Plate (Optional)" name="license_plate" value={formData.license_plate} onChange={handleChange} error={validationErrors.license_plate} placeholder="e.g., ABC-1234" />
          </div>

          <div className="form-row">
            {/* ✅ FIX: Added autoComplete="off" to prevent browser autofill from messing up the VIN */}
            <Input label="VIN (Vehicle Identification Number)" name="vin" value={formData.vin} onChange={handleChange} error={validationErrors.vin} placeholder="Enter 17-character VIN" autoComplete="off" />
            <Input label="Engine Type" name="engine_type" value={formData.engine_type} onChange={handleChange} error={validationErrors.engine_type} placeholder="e.g., V6, Electric, Hybrid" />
          </div>

          {!isEditMode && user?.role && ['admin', 'service'].includes(String(user.role).toLowerCase()) && (
            <div className="form-group">
              <Input
                label="Owner UID (Customer)"
                value={ownerUid}
                onChange={(e) => {
                  setOwnerUid(e.target.value);
                  if (validationErrors.ownerUid) setValidationErrors({ ...validationErrors, ownerUid: '' });
                }}
                placeholder="Enter customer/owner UID"
                error={validationErrors.ownerUid}
                required
              />
              {/* ✅ FIX: Display the prefilled owner name so the admin knows who they are creating it for */}
              {prefilledOwnerName && ownerUid === prefilledOwnerId && (
                <small style={{ color: 'var(--text-secondary, #6c757d)', marginTop: '0.25rem', display: 'block' }}>
                  Creating vehicle for: <strong>{prefilledOwnerName}</strong>
                </small>
              )}
            </div>
          )}

          <Input label="Current Mileage (km)" type="number" name="mileage" value={formData.mileage} onChange={handleChange} error={validationErrors.mileage} />

          <div className="form-actions">
            <Button type="button" variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" variant="primary" disabled={isLoading}>
              {isLoading ? (isEditMode ? 'Updating...' : 'Creating...') : (isEditMode ? 'Update Vehicle' : 'Create Vehicle')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
};

export default VehicleForm;