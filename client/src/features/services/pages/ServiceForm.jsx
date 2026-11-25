import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useParams, Link, useSearchParams } from 'react-router-dom';
import { servicesAPI } from '../servicesAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import { techniciansAPI } from '../../servicecenters/techniciansAPI';
import { useAuth } from '../../../hooks/useAuth';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import {
  createServiceStart, createServiceSuccess, createServiceFailure,
  updateServiceStart, updateServiceSuccess, updateServiceFailure,
  fetchServiceByIdStart, fetchServiceByIdSuccess, fetchServiceByIdFailure,
  clearError,
} from '../servicesSlice';
import { fetchVehiclesStart, fetchVehiclesSuccess, fetchVehiclesFailure } from '../../vehicles/vehiclesSlice';
import Loader from '../../../components/common/Loader';
import {
  Wrench,
  Calendar,
  DollarSign,
  Gauge,
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  UserCheck,
  Car,
  Search,
  FileCheck,
  Tag,
  ClipboardList,
  Plus,
  Users,
  ExternalLink,
  User
} from 'lucide-react';

const ServiceForm = ({ embedded = false, onSuccess = null }) => {
  const { id, vehicleId } = useParams();
  const [searchParams] = useSearchParams();
  const isEditMode = !!id;
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentService, isLoading, error } = useSelector((state) => state.services);
  const { vehicles, isLoading: vehiclesLoading } = useSelector((state) => state.vehicles);
  const { user } = useAuth();
  const { selectedCustomer } = useSelectedCustomer();

  const canSearchByUid = ['admin', 'service_center', 'super_admin'].includes(String(user?.role || '').toLowerCase());
  const isAuthorizedToLog = canSearchByUid;
  const isOwnerUser = String(user?.role || '').toUpperCase() === 'OWNER';

  const [selectedVehicleId, setSelectedVehicleId] = useState(vehicleId || searchParams.get('vehicleId') || '');
  const [searchMethod, setSearchMethod] = useState('plate');
  const [licensePlateInput, setLicensePlateInput] = useState('');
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
  const [rosterMembers, setRosterMembers] = useState([]);
  const [technicianName, setTechnicianName] = useState('');
  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [technicianInputMode, setTechnicianInputMode] = useState('roster');
  const [showQuickAddTech, setShowQuickAddTech] = useState(false);
  const [quickTechName, setQuickTechName] = useState('');
  const [quickTechRole, setQuickTechRole] = useState('Master Mechanic (Engine & Transmission)');
  const [quickTechPhone, setQuickTechPhone] = useState('');
  const [quickTechSubmitting, setQuickTechSubmitting] = useState(false);
  const [quickTechError, setQuickTechError] = useState('');

  const handleQuickAddTechnician = async (e) => {
    if (e) e.preventDefault();
    if (!quickTechName.trim()) {
      setQuickTechError('Technician name is required');
      return;
    }
    setQuickTechSubmitting(true);
    setQuickTechError('');
    try {
      const created = await techniciansAPI.addTechnician({
        name: quickTechName.trim(),
        role: quickTechRole.trim() || 'General Technician',
        phone: quickTechPhone.trim(),
        status: 'active',
      });
      const refreshed = await servicesAPI.getWorkshopMembers();
      setRosterMembers(refreshed);
      setSelectedMemberId(created.id);
      setTechnicianName(created.name);
      setTechnicianInputMode('roster');
      setQuickTechName('');
      setQuickTechPhone('');
      setShowQuickAddTech(false);
    } catch (err) {
      setQuickTechError(err.message || 'Failed to add technician');
    } finally {
      setQuickTechSubmitting(false);
    }
  };

  useEffect(() => {
    const loadWorkshopMembers = async () => {
      try {
        let members = await servicesAPI.getWorkshopMembers();
        if (!Array.isArray(members) || members.length === 0) {
          members = await techniciansAPI.getTechnicians();
        }
        if (Array.isArray(members) && members.length > 0) {
          setRosterMembers(members);
          setTechnicianInputMode('roster');
        }
      } catch {
        const fallback = await techniciansAPI.getTechnicians().catch(() => []);
        if (Array.isArray(fallback) && fallback.length > 0) {
          setRosterMembers(fallback);
          setTechnicianInputMode('roster');
        }
      }
    };
    loadWorkshopMembers();

    window.addEventListener('focus', loadWorkshopMembers);
    window.addEventListener('storage', loadWorkshopMembers);
    return () => {
      window.removeEventListener('focus', loadWorkshopMembers);
      window.removeEventListener('storage', loadWorkshopMembers);
    };
  }, []);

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
    if (isOwnerUser && vehicles.length === 0 && !vehiclesLoading && !isEditMode && !selectedCustomer && !vehicleId) {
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
  }, [dispatch, vehicles.length, vehiclesLoading, isEditMode, selectedCustomer, vehicleId, isOwnerUser]);

  useEffect(() => {
    const paramUsername = searchParams.get('username') || searchParams.get('uid');
    if (paramUsername && !ownerInfo && !selectedCustomer) {
      const clean = paramUsername.trim().replace(/^@/, '');
      setOwnerUid(clean);
      setSearchMethod('uid');
      usersAPI.getByUsername(clean).then(async (userData) => {
        if (userData && userData.id) {
          setOwnerInfo(userData);
          const vList = await vehiclesAPI.getByOwner(userData.id);
          setOwnerVehicles(vList);
          if (vList.length === 1) setSelectedVehicleId(vList[0].id);
        }
      }).catch(() => { });
    }
  }, [searchParams, ownerInfo, selectedCustomer]);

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
    const vId = vehicleId || searchParams.get('vehicleId');
    if (vId && !selectedVehicleId) {
      setSelectedVehicleId(vId);
    }
  }, [vehicleId, searchParams, selectedVehicleId]);

  useEffect(() => {
    if (!selectedVehicleId) {
      if (!isEditMode) {
        setFormData((prev) => ({ ...prev, mileage: '' }));
      }
      return;
    }
    if (isEditMode && currentService?.vehicle_id === selectedVehicleId && currentService?.mileage !== undefined && currentService?.mileage !== null) {
      return;
    }
    let isCancelled = false;
    const fetchVehicleData = async () => {
      try {
        const vehicle = await vehiclesAPI.getById(selectedVehicleId);
        if (!isCancelled && vehicle) {
          const vehicleMileage = vehicle.mileage !== null && vehicle.mileage !== undefined ? String(vehicle.mileage) : '';
          setFormData((prev) => ({
            ...prev,
            mileage: vehicleMileage,
          }));
        }
      } catch (err) {
        console.error('Failed to fetch vehicle mileage from backend:', err);
      }
    };
    fetchVehicleData();
    return () => {
      isCancelled = true;
    };
  }, [selectedVehicleId, isEditMode, currentService?.vehicle_id, currentService?.mileage]);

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

      if (currentService.assigned_members?.length > 0) {
        const assigned = currentService.assigned_members[0];
        setTechnicianName(assigned.member_name || assigned.notes || '');
        setSelectedMemberId(assigned.member_id || '');
        if (assigned.member_id) setTechnicianInputMode('roster');
        else setTechnicianInputMode('manual');
      } else if (currentService.technician_name) {
        setTechnicianName(currentService.technician_name);
        setTechnicianInputMode('manual');
      }
    }
  }, [currentService, isEditMode]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
    if (validationErrors[name]) setValidationErrors({ ...validationErrors, [name]: '' });
  };

  const handleFileChange = (e) => setFormData({ ...formData, invoice: e.target.files[0] });

  const handleLicensePlateChange = (e) => {
    setLicensePlateInput(e.target.value);
    if (ownerSearchError) setOwnerSearchError('');
  };

  const handleSearchByPlate = async () => {
    const plate = licensePlateInput.trim();
    if (!plate) {
      setOwnerSearchError('License plate is required');
      return;
    }

    setOwnerSearchError('');
    setOwnerSearchLoading(true);
    setOwnerInfo(null);
    setOwnerVehicles([]);
    setSelectedVehicleId('');

    try {
      const foundVehicle = await vehiclesAPI.searchByLicensePlate(plate);
      if (!foundVehicle) {
        setOwnerSearchError(`No vehicle found with license plate "${plate.toUpperCase()}".`);
        return;
      }

      setOwnerVehicles([foundVehicle]);
      setSelectedVehicleId(foundVehicle.id);

      const ownerId = foundVehicle.current_owner_id || foundVehicle.owner_id;
      if (ownerId) {
        try {
          const userData = await usersAPI.getById(ownerId);
          setOwnerInfo(userData);
        } catch {
        }
      }
    } catch (err) {
      setOwnerSearchError(err.response?.data?.message || 'Unable to locate vehicle by license plate');
    } finally {
      setOwnerSearchLoading(false);
    }
  };

  const handleOwnerUidChange = (e) => {
    setOwnerUid(e.target.value);
    if (ownerSearchError) setOwnerSearchError('');
  };

  const handleSearchOwner = async () => {
    const query = ownerUid.trim().replace(/^@/, '');
    if (!query) { setOwnerSearchError('Customer username is required'); return; }

    setOwnerSearchError('');
    setOwnerSearchLoading(true);
    setOwnerInfo(null);
    setOwnerVehicles([]);
    setSelectedVehicleId('');

    try {
      const userData = await usersAPI.getById(query);
      if (!userData || !userData.id) {
        setOwnerSearchError(`No customer found with username '@${query}'`);
        return;
      }
      setOwnerInfo(userData);
      const vehicles = await vehiclesAPI.getByOwner(userData.id);
      setOwnerVehicles(vehicles);
      if (vehicles.length === 1) setSelectedVehicleId(vehicles[0].id);
      if (vehicles.length === 0) setOwnerSearchError(`No vehicles found for @${userData.username || 'this customer'}.`);
    } catch (err) {
      setOwnerSearchError(err.response?.data?.message || 'Unable to locate customer');
    } finally {
      setOwnerSearchLoading(false);
    }
  };

  const validateForm = () => {
    const errors = {};
    if (canSearchByUid && !isEditMode && !ownerInfo && !selectedCustomer) {
      errors.customer = 'Enforced selection: Please search and select a customer by @username before creating a service record.';
    }
    if (!selectedVehicleId) errors.vehicle_id = 'Vehicle is required';
    if (!formData.service_date) errors.service_date = 'Service date is required';
    if (!formData.service_type || !formData.service_type.trim()) errors.service_type = 'Service type is required';
    if (!formData.parts_replaced || !formData.parts_replaced.trim()) errors.parts_replaced = 'Parts replaced or service details are required';
    if (formData.mileage && (isNaN(formData.mileage) || formData.mileage < 0)) errors.mileage = 'Mileage must be a positive number';
    if (formData.cost) {
      const costNum = parseFloat(formData.cost);
      if (isNaN(costNum) || costNum < 0) errors.cost = 'Cost must be a positive number';
    }
    return errors;
  };

  const showSearchPanel = !vehicleId && !isEditMode && canSearchByUid && !selectedCustomer;

  const showVehicleDropdownForOwner = isOwnerUser && vehicles.length >= 1 && !isEditMode && !vehicleId;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      if (errors.customer) {
        setOwnerSearchError(errors.customer);
      }
      return;
    }

    const serviceData = {
      ...formData,
      vehicle_id: selectedVehicleId,
      technician_name: technicianName.trim(),
      member_id: selectedMemberId || null,
    };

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
        if (onSuccess) {
          onSuccess(data);
        } else {
          navigate('/dashboard/services');
        }
      } catch (err) {
        dispatch(createServiceFailure(err.response?.data?.message || 'Failed to create service'));
      }
    }
  };

  if ((isLoading && isEditMode && !currentService) || vehiclesLoading) return <Loader fullScreen />;

  if (!isAuthorizedToLog) {
    return (
      <div className="max-w-2xl mx-auto py-12 px-4 animate-fade-up">
        <div className="bg-white rounded-2xl border border-rose-200 p-8 text-center space-y-4 shadow-sm">
          <div className="w-14 h-14 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
            <Wrench className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-black text-slate-900">Access Restricted</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Only authorized <strong>Service Center</strong> accounts have permissions to record and certify vehicle service records into the official ledger.
            </p>
          </div>
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 text-left max-w-md mx-auto">
            <span className="font-bold block mb-1">How Service Records are Logged:</span>
            To maintain authenticity and prevent fraudulent odometer tampering, service history records are officially stamped by verified workshops when your vehicle undergoes maintenance or repair.
          </div>
          <div className="pt-2 flex justify-center gap-3">
            <Link
              to="/dashboard/vehicles"
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
            >
              Return to Vehicle Garage
            </Link>
            {vehicleId && (
              <Link
                to={`/dashboard/maintenance/new?vehicleId=${vehicleId}`}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-xs"
              >
                Book Service Appointment
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
              title="Go Back"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <span className="text-xs font-bold text-blue-600 bg-blue-50 border border-blue-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {isEditMode ? 'Record Management' : 'Digital Logbook Entry'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <Wrench className="w-7 h-7 text-blue-600" />
            <span>{isEditMode ? 'Edit Service Record' : 'Log Verified Service Record'}</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500">
            {isEditMode
              ? 'Update maintenance details, technician diagnostics, and service invoices.'
              : 'Record official maintenance details, parts installed, odometer readings, and upload verified invoices.'}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl flex items-center gap-3 text-rose-800 text-sm font-semibold">
          <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
              1
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Customer & Vehicle Identity</h2>
              <p className="text-xs text-slate-500">Identify the vehicle owner via their unique username or select from your garage</p>
            </div>
          </div>

          {showSearchPanel ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 p-1 bg-slate-100 rounded-xl w-fit">
                <button
                  type="button"
                  onClick={() => {
                    setSearchMethod('plate');
                    setOwnerSearchError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${searchMethod === 'plate'
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <Car className="w-3.5 h-3.5" />
                  <span>Search by License Plate</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSearchMethod('uid');
                    setOwnerSearchError('');
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${searchMethod === 'uid'
                      ? 'bg-white text-blue-600 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Search by Customer Username</span>
                </button>
              </div>

              {searchMethod === 'plate' ? (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Vehicle License Plate
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        name="license_plate_search"
                        value={licensePlateInput}
                        onChange={handleLicensePlateChange}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchByPlate(); } }}
                        placeholder="Enter vehicle license plate (e.g. ABC-123, LEA-20-1234)"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white uppercase tracking-wider"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSearchByPlate}
                      disabled={ownerSearchLoading}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Car className="w-4 h-4" />
                      <span>{ownerSearchLoading ? 'Searching...' : 'Locate Vehicle'}</span>
                    </button>
                  </div>
                  {ownerSearchError ? (
                    <p className="text-xs text-rose-600 font-semibold mt-1.5">{ownerSearchError}</p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Fast search: lookup the specific vehicle using its short registration or license plate number.
                    </p>
                  )}
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Customer Username
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2.5">
                    <div className="relative flex-1">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        name="owner_uid"
                        value={ownerUid}
                        onChange={handleOwnerUidChange}
                        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchOwner(); } }}
                        placeholder="Search Customer by Username"
                        className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSearchOwner}
                      disabled={ownerSearchLoading}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <UserCheck className="w-4 h-4" />
                      <span>{ownerSearchLoading ? 'Searching...' : 'Locate Customer'}</span>
                    </button>
                  </div>
                  {ownerSearchError ? (
                    <p className="text-xs text-rose-600 font-semibold mt-1.5">{ownerSearchError}</p>
                  ) : (
                    <p className="text-[11px] text-slate-500 mt-1.5">
                      Enter the customer's unique @username to load their registered vehicles and link this verified record.
                    </p>
                  )}
                </div>
              )}

              {ownerInfo && (
                <div className="bg-gradient-to-r from-blue-50/80 to-indigo-50/80 border border-blue-200/80 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center font-black text-sm">
                      {ownerInfo.name ? ownerInfo.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <h4 className="text-sm font-extrabold text-slate-900">{ownerInfo.name || 'Verified Customer'}</h4>
                      <p className="text-xs text-slate-600 font-medium">{ownerInfo.email || 'No email on file'}</p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[10px] font-bold text-blue-700 bg-white border border-blue-200 px-2 py-0.5 rounded">
                      Role: {ownerInfo.role || 'Owner'}
                    </span>
                    <span className="text-[10px] font-mono text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded">
                      @{ownerInfo.username || ownerInfo.id}
                    </span>
                  </div>
                </div>
              )}

              {ownerVehicles.length > 0 && (
                <div className="space-y-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider">
                    Select Target Vehicle <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ownerVehicles.map((v) => {
                      const isSelected = selectedVehicleId === v.id;
                      return (
                        <div
                          key={v.id}
                          onClick={() => setSelectedVehicleId(v.id)}
                          className={`p-4 rounded-xl border-2 transition-all cursor-pointer flex items-center justify-between ${isSelected
                              ? 'border-blue-600 bg-blue-50/60 shadow-xs'
                              : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/60 hover:border-slate-300'
                            }`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${isSelected ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'
                              }`}>
                              <Car className="w-5 h-5" />
                            </div>
                            <div>
                              <p className="text-xs font-bold text-slate-900">
                                {v.make} {v.model} {v.year ? `(${v.year})` : ''}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                                Plate: {v.license_plate || v.registration_number || v.vin?.slice(0, 8) || 'N/A'}
                              </p>
                            </div>
                          </div>
                          {isSelected && (
                            <CheckCircle2 className="w-5 h-5 text-blue-600 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                  {validationErrors.vehicle_id && (
                    <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.vehicle_id}</p>
                  )}
                </div>
              )}
            </div>
          ) : !vehicleId || showVehicleDropdownForOwner ? (
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-2">
                Vehicle <span className="text-rose-500">*</span>
              </label>
              <select
                name="vehicle_id"
                value={selectedVehicleId}
                onChange={(e) => setSelectedVehicleId(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white cursor-pointer"
                required
              >
                <option value="">Choose a vehicle from garage</option>
                {vehicles.map(v => (
                  <option key={v.id} value={v.id}>
                    {v.make} {v.model} {v.year ? `(${v.year})` : ''} — {v.license_plate || v.registration_number || v.vin}
                  </option>
                ))}
              </select>
              {validationErrors.vehicle_id && (
                <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.vehicle_id}</p>
              )}
            </div>
          ) : null}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-5">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
              2
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Service Specifications</h2>
              <p className="text-xs text-slate-500">Specify maintenance performed, service date, mileage, and cost</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>Service Date</span> <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                name="service_date"
                value={formData.service_date}
                onChange={handleChange}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                required
              />
              {validationErrors.service_date && (
                <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.service_date}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-blue-600" />
                <span>Service Type / Category</span> <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="service_type"
                value={formData.service_type}
                onChange={handleChange}
                placeholder="e.g., Oil Change, Brake Inspection, Major Tuning"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
                required
              />
              {validationErrors.service_type && (
                <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.service_type}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <Gauge className="w-3.5 h-3.5 text-blue-600" />
                <span>Odometer Mileage (km)</span>
              </label>
              <input
                type="number"
                name="mileage"
                value={formData.mileage}
                onChange={handleChange}
                placeholder="e.g., 45000"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
              />
              {validationErrors.mileage && (
                <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.mileage}</p>
              )}
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <DollarSign className="w-3.5 h-3.5 text-blue-600" />
                <span>Total Cost (PKR)</span>
              </label>
              <input
                type="number"
                step="0.01"
                name="cost"
                value={formData.cost}
                onChange={handleChange}
                placeholder="e.g., 14500"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
              />
              {validationErrors.cost && (
                <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.cost}</p>
              )}
            </div>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-blue-600" />
                <span>Assigned Technician & Mechanic</span>
                {rosterMembers.length > 0 && (
                  <span className="ml-1.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-700">
                    {rosterMembers.length} available
                  </span>
                )}
              </label>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={() => setShowQuickAddTech((prev) => !prev)}
                  className="inline-flex items-center gap-1 font-bold text-blue-600 hover:text-blue-700 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{showQuickAddTech ? 'Cancel Quick Add' : 'Add New Tech'}</span>
                </button>

                <span className="text-slate-300">|</span>

                <button
                  type="button"
                  onClick={() => {
                    setTechnicianInputMode((prev) => (prev === 'roster' ? 'manual' : 'roster'));
                    if (technicianInputMode === 'roster') {
                      setSelectedMemberId('');
                    }
                  }}
                  className="text-slate-600 hover:text-slate-900 font-medium cursor-pointer underline decoration-dotted"
                >
                  {technicianInputMode === 'roster' ? 'Type Custom Name' : 'Pick from Roster'}
                </button>

                <span className="text-slate-300">|</span>

                <Link
                  to="/dashboard/profile"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600 font-medium transition-colors"
                  title="Open Workshop Settings in new tab to manage technicians"
                >
                  <span>Workshop Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {showQuickAddTech && (
              <div className="p-3.5 bg-white border border-blue-200 rounded-xl shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-blue-600" />
                    <span className="text-xs font-bold text-slate-900">Add New Technician to Workshop Roster</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowQuickAddTech(false)}
                    className="text-xs text-slate-400 hover:text-slate-600"
                  >
                    ✕
                  </button>
                </div>

                {quickTechError && (
                  <p className="text-xs text-rose-600 font-semibold bg-rose-50 px-2.5 py-1 rounded-md">
                    {quickTechError}
                  </p>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Technician Name *</label>
                    <input
                      type="text"
                      value={quickTechName}
                      onChange={(e) => setQuickTechName(e.target.value)}
                      placeholder="e.g., Lead Mechanic"
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Role / Designation</label>
                    <select
                      value={quickTechRole}
                      onChange={(e) => setQuickTechRole(e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 cursor-pointer"
                    >
                      <option value="Master Mechanic (Engine & Transmission)">Master Mechanic (Engine & Transmission)</option>
                      <option value="Senior Brake & Suspension Specialist">Senior Brake & Suspension Specialist</option>
                      <option value="Auto Electrician & AC Specialist">Auto Electrician & AC Specialist</option>
                      <option value="Diagnostic Technician">Diagnostic Technician</option>
                      <option value="General Service Mechanic">General Service Mechanic</option>
                      <option value="Tire & Alignment Specialist">Tire & Alignment Specialist</option>
                    </select>
                  </div>

                  <div className="sm:col-span-1">
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Phone Number (Optional)</label>
                    <input
                      type="text"
                      value={quickTechPhone}
                      onChange={(e) => setQuickTechPhone(e.target.value)}
                      placeholder="e.g., +92 300 1234567"
                      className="w-full px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowQuickAddTech(false)}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleQuickAddTechnician}
                    disabled={quickTechSubmitting || !quickTechName.trim()}
                    className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all cursor-pointer disabled:opacity-50"
                  >
                    {quickTechSubmitting ? 'Saving...' : 'Save & Select Technician'}
                  </button>
                </div>
              </div>
            )}

            {technicianInputMode === 'roster' ? (
              <div className="space-y-2">
                <select
                  value={selectedMemberId}
                  onChange={(e) => {
                    const mId = e.target.value;
                    setSelectedMemberId(mId);
                    const found = rosterMembers.find((m) => String(m.id) === String(mId));
                    if (found) {
                      const name = (found.first_name || found.last_name)
                        ? `${found.first_name || ''} ${found.last_name || ''}`.trim()
                        : (found.name || found.email || 'Technician');
                      setTechnicianName(name);
                    } else {
                      setTechnicianName('');
                    }
                  }}
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer shadow-2xs"
                >
                  <option value="">-- Choose Assigned Technician from Workshop Roster --</option>
                  {rosterMembers.map((m) => {
                    const displayName = (m.first_name || m.last_name)
                      ? `${m.first_name || ''} ${m.last_name || ''}`.trim()
                      : (m.name || m.email || 'Technician');
                    const roleLabel = m.role ? ` • ${m.role}` : '';
                    const phoneLabel = m.phone ? ` (${m.phone})` : '';
                    return (
                      <option key={m.id} value={m.id}>
                        {displayName}{roleLabel}{phoneLabel}
                      </option>
                    );
                  })}
                </select>

                {selectedMemberId && (
                  <div className="flex items-center justify-between p-2.5 bg-blue-50/70 border border-blue-100 rounded-xl text-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shadow-2xs">
                        {technicianName ? technicianName.charAt(0).toUpperCase() : 'T'}
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{technicianName}</span>
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-extrabold bg-emerald-100 text-emerald-700">
                            Assigned
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {rosterMembers.find((m) => String(m.id) === String(selectedMemberId))?.role || 'Workshop Staff'}
                          {rosterMembers.find((m) => String(m.id) === String(selectedMemberId))?.phone && (
                            <> • {rosterMembers.find((m) => String(m.id) === String(selectedMemberId))?.phone}</>
                          )}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedMemberId('');
                        setTechnicianName('');
                      }}
                      className="text-xs font-semibold text-slate-400 hover:text-rose-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}

                <p className="text-[11px] text-slate-500">
                  Technician assigned to perform inspections, repairs, and diagnostics on this vehicle.
                </p>
              </div>
            ) : (
              <div>
                <input
                  type="text"
                  value={technicianName}
                  onChange={(e) => {
                    setTechnicianName(e.target.value);
                    setSelectedMemberId('');
                  }}
                  placeholder="e.g., Lead Mechanic / Diagnostic Technician"
                  className="w-full px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 shadow-2xs"
                />
                <p className="text-[11px] text-slate-500 mt-1">
                  Specify the name of the workshop mechanic or guest technician assigned to this job.
                </p>
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <ClipboardList className="w-3.5 h-3.5 text-blue-600" />
              <span>Parts Replaced or Repaired</span> <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              name="parts_replaced"
              value={formData.parts_replaced}
              onChange={handleChange}
              placeholder="e.g., Synthetic Oil (5W-30), Oil Filter, Front Ceramic Brake Pads"
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white"
              required
            />
            {validationErrors.parts_replaced && (
              <p className="text-xs text-rose-600 font-semibold mt-1">{validationErrors.parts_replaced}</p>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              <span>Technician Diagnostics & Workshop Notes</span>
            </label>
            <textarea
              name="technician_notes"
              rows={3}
              value={formData.technician_notes}
              onChange={handleChange}
              placeholder="Additional technician observations, tire health check, recommendations for next service..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium text-slate-900 focus:outline-none focus:border-blue-500 focus:bg-white resize-none"
            />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
              3
            </div>
            <div>
              <h2 className="text-sm font-bold text-slate-900">Verified Invoice & Documentation</h2>
              <p className="text-xs text-slate-500">Attach digital invoice, receipt, or inspection certificate</p>
            </div>
          </div>

          <div className="border-2 border-dashed border-slate-200 hover:border-blue-400 rounded-2xl p-6 text-center transition-colors bg-slate-50/50">
            <UploadCloud className="w-8 h-8 text-blue-600 mx-auto mb-2" />
            <p className="text-xs font-bold text-slate-800">
              Upload Official Invoice / Work Order
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Accepted formats: PDF, JPG, PNG (Max 10 MB)
            </p>
            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              className="mt-3 text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3.5 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-blue-600 file:text-white hover:file:bg-blue-700 cursor-pointer"
            />

            {formData.invoice && (
              <div className="mt-3 inline-flex items-center gap-2 px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg text-xs font-bold">
                <FileCheck className="w-4 h-4 text-emerald-600" />
                <span>Selected: {formData.invoice.name}</span>
              </div>
            )}

            {currentService?.invoice_url && (
              <p className="text-xs text-slate-600 mt-2">
                Existing invoice on file:{' '}
                <a
                  href={currentService.invoice_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-blue-600 hover:underline"
                >
                  View Current Invoice Document ↗
                </a>
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-5 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isLoading}
            className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold shadow-md shadow-blue-600/20 transition-all disabled:opacity-50 flex items-center gap-2 cursor-pointer"
          >
            {isLoading ? (
              <span>Saving...</span>
            ) : (
              <>
                <CheckCircle2 className="w-4 h-4" />
                <span>{isEditMode ? 'Update Service Record' : 'Save Verified Service Record'}</span>
              </>
            )}
          </button>
        </div>

      </form>
    </div>
  );
};

export default ServiceForm;