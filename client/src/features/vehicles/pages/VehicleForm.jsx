import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams, useLocation, Link, useSearchParams } from 'react-router-dom';
import {
  Car,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Hash,
  Calendar,
  Gauge,
  Fuel,
  User,
  Sparkles
} from 'lucide-react';
import { vehiclesAPI } from '../vehiclesAPI';
import {
  createVehicleStart, createVehicleSuccess, createVehicleFailure,
  updateVehicleStart, updateVehicleSuccess, updateVehicleFailure,
  fetchVehicleByIdStart, fetchVehicleByIdSuccess, fetchVehicleByIdFailure,
  clearError,
} from '../vehiclesSlice';
import { getFullName } from '../../../utils/nameUtils';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';

export default function VehicleForm() {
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
  const isAuthorizedStaff = ['service_center', 'admin', 'super_admin'].includes(userRole);

  const prefilledOwnerId = location.state?.owner_id || searchParams.get('username') || searchParams.get('uid') || selectedCustomer?.username || selectedCustomer?.id || '';
  const prefilledOwnerName = location.state?.owner_name || (selectedCustomer ? getFullName(selectedCustomer) : '');

  const [formData, setFormData] = useState({
    make: '',
    model: '',
    year: '',
    license_plate: '',
    vin: '',
    engine_type: 'petrol',
    mileage: '',
  });

  const [ownerUid, setOwnerUid] = useState(prefilledOwnerId || '');
  const [validationErrors, setValidationErrors] = useState({});

  const fetchVehicle = useCallback(async () => {
    dispatch(fetchVehicleByIdStart());
    try {
      const data = await vehiclesAPI.getById(id);
      dispatch(fetchVehicleByIdSuccess(data));
    } catch (err) {
      console.error('Failed to load vehicle:', err);
    }
  }, [dispatch, id]);

  useEffect(() => {
    if (isEditMode) {
      fetchVehicle();
    }
    return () => {
      dispatch(clearError());
    };
  }, [isEditMode, fetchVehicle, dispatch]);

  useEffect(() => {
    if (isEditMode && currentVehicle) {
      setFormData({
        make: currentVehicle.make || '',
        model: currentVehicle.model || '',
        year: currentVehicle.year || '',
        license_plate: currentVehicle.license_plate || '',
        vin: currentVehicle.vin || '',
        engine_type: currentVehicle.engine_type || 'petrol',
        mileage: currentVehicle.mileage || '',
      });
    }
  }, [currentVehicle, isEditMode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (validationErrors[name]) {
      setValidationErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.make.trim()) errors.make = 'Vehicle make is required';
    if (!formData.model.trim()) errors.model = 'Vehicle model is required';

    const yearNum = parseInt(formData.year, 10);
    const currentYear = new Date().getFullYear();
    if (!formData.year) {
      errors.year = 'Manufacturing year is required';
    } else if (isNaN(yearNum) || yearNum < 1900 || yearNum > currentYear + 1) {
      errors.year = `Year must be between 1900 and ${currentYear + 1}`;
    }

    if (formData.mileage && (isNaN(formData.mileage) || parseFloat(formData.mileage) < 0)) {
      errors.mileage = 'Mileage must be a positive number';
    }

    if (!isEditMode) {
      if (!ownerUid.trim()) {
        errors.ownerUid = 'Customer @username is required';
      }
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    if (isEditMode) {
      dispatch(updateVehicleStart());
      try {
        const data = await vehiclesAPI.update(id, formData);
        dispatch(updateVehicleSuccess(data));
        navigate(`/dashboard/vehicles/${id}`);
      } catch (err) {
        const message = err.response?.data?.message || err.message || 'Failed to update vehicle';
        dispatch(updateVehicleFailure(message));
      }
    } else {
      dispatch(createVehicleStart());
      try {
        const dataToSubmit = { ...formData };
        if (ownerUid) {
          dataToSubmit.owner_id = ownerUid.trim();
        }

        const data = await vehiclesAPI.create(dataToSubmit);
        dispatch(createVehicleSuccess(data));
        navigate('/dashboard/vehicles');
      } catch (err) {
        const message = err.response?.data?.error || err.response?.data?.message || err.message || 'Failed to register vehicle';
        if (err.response?.status === 409) {
          dispatch(createVehicleFailure('A vehicle with this VIN or License Plate already exists.'));
        } else {
          dispatch(createVehicleFailure(message));
        }
      }
    }
  };

  if (!isAuthorizedStaff) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4">
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
            <ShieldAlert className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-black text-slate-900">Access Restricted</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Only authorized <strong>Service Center</strong> accounts have permissions to {isEditMode ? 'modify vehicle specifications' : 'register customer vehicles into the central registry'}.
            </p>
          </div>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-left max-w-md mx-auto">
            <span className="font-bold block mb-1">Authentic Digital Ledger Integrity:</span>
            To protect your vehicle's resale value and ensure genuine maintenance history, vehicle specifications and odometer updates are strictly managed and verified by registered repair workshops.
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/dashboard/vehicles"
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
            >
              Return to Vehicle Garage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading && isEditMode && !currentVehicle) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-400">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-xs font-medium">Loading vehicle record...</span>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-12">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>
        <span className="px-2.5 py-1 bg-blue-50 text-blue-700 text-[11px] font-extrabold rounded-lg uppercase tracking-wider">
          {isEditMode ? 'Edit Mode' : 'Service Center Registry'}
        </span>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
          <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Car className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
              {isEditMode ? 'Update Vehicle Record' : 'Register Customer Vehicle'}
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {isEditMode
                ? 'Modify vehicle specs, engine specifications, or registration numbers'
                : 'Authorized service center intake form: Register a customer vehicle into AutoTrack.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="flex-1">
              <span className="font-bold">Error: </span>
              {error}
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isEditMode && (
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-blue-600" />
                  <span>Customer / Vehicle Owner Username *</span>
                </label>
                {prefilledOwnerName && (
                  <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Linked to: {prefilledOwnerName}
                  </span>
                )}
              </div>
              <input
                type="text"
                value={ownerUid}
                onChange={(e) => {
                  setOwnerUid(e.target.value);
                  if (validationErrors.ownerUid) {
                    setValidationErrors((prev) => ({ ...prev, ownerUid: '' }));
                  }
                }}
                placeholder="Enter customer @username"
                className={`w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border ${validationErrors.ownerUid ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-blue-200'
                  } rounded-xl focus:outline-none focus:ring-2`}
                required
              />
              {validationErrors.ownerUid && (
                <p className="text-[11px] text-rose-600 font-medium">{validationErrors.ownerUid}</p>
              )}
              <p className="text-[11px] text-slate-500">
                Service center intake requires assigning the registered car to the client customer account using their @username.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Make / Manufacturer *
              </label>
              <input
                type="text"
                name="make"
                value={formData.make}
                onChange={handleChange}
                placeholder="e.g., Toyota, Honda, Hyundai"
                className={`w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border ${validationErrors.make ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-blue-200'
                  } rounded-xl focus:outline-none focus:ring-2`}
                required
              />
              {validationErrors.make && (
                <p className="text-[11px] text-rose-600 font-medium">{validationErrors.make}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                Model Name *
              </label>
              <input
                type="text"
                name="model"
                value={formData.model}
                onChange={handleChange}
                placeholder="e.g., Civic, Corolla, Yaris, Sportage"
                className={`w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border ${validationErrors.model ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-blue-200'
                  } rounded-xl focus:outline-none focus:ring-2`}
                required
              />
              {validationErrors.model && (
                <p className="text-[11px] text-rose-600 font-medium">{validationErrors.model}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>Manufacturing Year *</span>
              </label>
              <input
                type="number"
                name="year"
                value={formData.year}
                onChange={handleChange}
                placeholder="e.g., 2022"
                min="1900"
                max={new Date().getFullYear() + 1}
                className={`w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border ${validationErrors.year ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-blue-200'
                  } rounded-xl focus:outline-none focus:ring-2`}
                required
              />
              {validationErrors.year && (
                <p className="text-[11px] text-rose-600 font-medium">{validationErrors.year}</p>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Hash className="w-3.5 h-3.5 text-slate-400" />
                <span>License Plate Number</span>
              </label>
              <input
                type="text"
                name="license_plate"
                value={formData.license_plate}
                onChange={handleChange}
                placeholder="e.g., LEB-19-4829 or ICT-482"
                className="w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">
                VIN (Vehicle Identification Number)
              </label>
              <input
                type="text"
                name="vin"
                value={formData.vin}
                onChange={handleChange}
                placeholder="17-character chassis number"
                className="w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-200 font-mono text-[11px]"
                autoComplete="off"
              />
              <p className="text-[10px] text-slate-400">Found on your vehicle registration book or dashboard</p>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
                <Fuel className="w-3.5 h-3.5 text-slate-400" />
                <span>Fuel Type</span>
              </label>
              <select
                name="engine_type"
                value={formData.engine_type}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-200 cursor-pointer"
              >
                <option value="petrol">Petrol (Gasoline)</option>
                <option value="diesel">Diesel</option>
                <option value="hybrid">Hybrid Electric (HEV/PHEV)</option>
                <option value="electric">Full Electric (BEV)</option>
                <option value="cng">CNG / Dual Fuel</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-700 flex items-center gap-1">
              <Gauge className="w-3.5 h-3.5 text-slate-400" />
              <span>Current Odometer Reading (km)</span>
            </label>
            <input
              type="number"
              name="mileage"
              value={formData.mileage}
              onChange={handleChange}
              placeholder="e.g., 42500"
              min="0"
              className={`w-full px-3.5 py-2.5 bg-white text-xs text-slate-900 border ${validationErrors.mileage ? 'border-rose-400 focus:ring-rose-200' : 'border-slate-300 focus:ring-blue-200'
                } rounded-xl focus:outline-none focus:ring-2`}
            />
            {validationErrors.mileage && (
              <p className="text-[11px] text-rose-600 font-medium">{validationErrors.mileage}</p>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center gap-2 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{isEditMode ? 'Updating...' : 'Registering...'}</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isEditMode ? 'Save Vehicle Changes' : 'Register Vehicle in System'}</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
