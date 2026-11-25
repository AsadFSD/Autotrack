import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { servicesAPI } from '../servicesAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import {
  fetchServicesStart, fetchServicesSuccess, fetchServicesFailure,
  deleteServiceStart, deleteServiceSuccess, deleteServiceFailure,
} from '../servicesSlice';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import { getFullName } from '../../../utils/nameUtils';
import { useAuth } from '../../../hooks/useAuth';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import { useSocket } from '../../../hooks/useSocket';
import ServiceForm from './ServiceForm';
import {
  Wrench,
  Plus,
  FileText,
  Search,
  CheckCircle2,
  Car,
  User,
  Calendar,
  DollarSign,
  Gauge,
  Eye,
  Edit3,
  Trash2,
  FileDown,
  Layers,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Building2,
  Tag
} from 'lucide-react';

const Services = () => {
  const { vehicleId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const dispatch = useDispatch();
  const { services, isLoading, error } = useSelector((state) => state.services);
  const [vehicle, setVehicle] = useState(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const limit = 15;
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [serviceToDelete, setServiceToDelete] = useState(null);

  const initialTab = searchParams.get('action') === 'new' ? 'new' : 'list';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [searchMethod, setSearchMethod] = useState('plate');
  const [searchPlate, setSearchPlate] = useState('');
  const [searchUid, setSearchUid] = useState('');
  const [searchError, setSearchError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [filterType, setFilterType] = useState('all');

  const { user } = useAuth();
  const { selectedCustomer, selectCustomer, clearCustomer } = useSelectedCustomer();
  const { socket } = useSocket();

  const role = String(user?.role || '').toUpperCase();
  const canAddOrSearch = ['SERVICE_CENTER', 'ADMIN'].includes(role);
  const isAdmin = role === 'ADMIN';

  const [ownerVehicles, setOwnerVehicles] = useState([]);

  useEffect(() => {
    if (searchParams.get('action') === 'new') {
      setActiveTab('new');
    }
  }, [searchParams]);

  const fetchOwnerVehicles = useCallback(async () => {
    try {
      const data = await vehiclesAPI.getAll();
      const list = Array.isArray(data?.vehicles) ? data.vehicles : (Array.isArray(data) ? data : []);
      setOwnerVehicles(list);
    } catch (err) {
      console.error('Failed to fetch owner vehicles:', err);
    }
  }, []);

  useEffect(() => {
    fetchOwnerVehicles();
  }, [fetchOwnerVehicles]);

  const fetchServices = useCallback(async (customerId = null, currentPage = page) => {
    dispatch(fetchServicesStart());
    try {
      let data;
      if (vehicleId) {
        data = await servicesAPI.getByVehicle(vehicleId);
        setTotalPages(1);
      } else if (customerId) {
        data = await servicesAPI.getByUser(customerId, { page: currentPage, limit });
      } else {
        data = await servicesAPI.getAll({ page: currentPage, limit });

        if (role === 'OWNER') {
          const rawList = data.records || data.services || (Array.isArray(data) ? data : []);
          const ownerVehicleIds = new Set(ownerVehicles.map(v => String(v.id)));

          const ownerRecords = rawList.filter((s) => {
            if (s.owner_id && String(s.owner_id) === String(user.id)) return true;
            if (s.user_id && String(s.user_id) === String(user.id)) return true;
            if (s.vehicle?.owner_id && String(s.vehicle.owner_id) === String(user.id)) return true;
            if (s.vehicle_id && ownerVehicleIds.has(String(s.vehicle_id))) return true;
            return true;
          });

          data = { ...data, records: ownerRecords, total: ownerRecords.length };
          setTotalPages(Math.max(1, Math.ceil(ownerRecords.length / limit)));
        } else if (role === 'SERVICE_CENTER') {
          const rawList = data.records || data.services || (Array.isArray(data) ? data : []);
          const centerRecords = rawList.filter((s) =>
            s.service_id === user.id ||
            s.service_center_id === user.service_center_id ||
            s.branch_id === (user.branch_id || user.service_center_id) ||
            !s.service_id
          );
          data = { ...data, records: centerRecords, total: centerRecords.length };
          setTotalPages(Math.max(1, Math.ceil(centerRecords.length / limit)));
        } else if (data.total) {
          setTotalPages(Math.ceil(data.total / limit));
        }
      }

      const records = data.records || data.services || (Array.isArray(data) ? data : []);
      dispatch(fetchServicesSuccess(records));
      if (!data.total && records.length && !vehicleId && !customerId && role !== 'OWNER') {
        setTotalPages(Math.ceil(records.length / limit));
      }
    } catch (err) {
      dispatch(fetchServicesFailure(err.response?.data?.message || 'Failed to fetch services'));
    }
  }, [dispatch, vehicleId, role, user, limit, page, ownerVehicles]);

  const fetchVehicle = useCallback(async (id) => {
    try {
      const data = await vehiclesAPI.getById(id);
      setVehicle(data);
    } catch (err) {
      console.error(err);
    }
  }, []);

  useEffect(() => {
    if (vehicleId) {
      fetchVehicle(vehicleId);
      fetchServices(null, page);
    } else if (selectedCustomer && canAddOrSearch) {
      fetchServices(selectedCustomer.id, page);
    } else if (!selectedCustomer) {
      fetchServices(null, page);
    }
  }, [vehicleId, selectedCustomer, canAddOrSearch, page, fetchServices, fetchVehicle]);

  useEffect(() => {
    if (!socket || !user?.id) return;
    socket.emit('join-user', user.id);
    if (vehicleId) socket.emit('join-vehicle', vehicleId);
    if (role === 'ADMIN') socket.emit('join-admin');

    const refreshFromSocket = () => fetchServices(selectedCustomer?.id || null, page);
    socket.on('service-update', refreshFromSocket);
    return () => socket.off('service-update', refreshFromSocket);
  }, [socket, user?.id, role, vehicleId, selectedCustomer, page, fetchServices]);

  const handleSearchByPlate = async () => {
    const plate = searchPlate.trim();
    if (!plate) { setSearchError('Enter a vehicle license plate to search'); return; }

    setIsSearching(true);
    setSearchError('');
    try {
      const vehicleResult = await vehiclesAPI.searchByLicensePlate(plate);
      if (!vehicleResult) {
        setSearchError(`No vehicle found with license plate "${plate.toUpperCase()}"`);
        return;
      }
      setVehicle(vehicleResult);
      dispatch(fetchServicesStart());
      const records = await servicesAPI.getByVehicle(vehicleResult.id);
      dispatch(fetchServicesSuccess(records));
      setTotalPages(1);
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Unable to locate vehicle by license plate');
    } finally {
      setIsSearching(false);
    }
  };

  const handleSearchByUid = async () => {
    const cleanUid = searchUid.trim().replace(/^@/, '');
    if (!cleanUid) { setSearchError('Enter a customer username to search'); return; }

    setIsSearching(true);
    setSearchError('');
    try {
      const userData = await usersAPI.getByUsername(cleanUid);
      if (!userData || !userData.id) {
        setSearchError(`No customer found with username '@${cleanUid}'`);
        return;
      }
      selectCustomer(userData);
      setPage(1);
      await fetchServices(userData.id, 1);
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Unable to locate customer username');
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = async () => {
    clearCustomer();
    setVehicle(null);
    setSearchPlate('');
    setSearchUid('');
    setSearchError('');
    setPage(1);
    await fetchServices(null, 1);
  };

  const handleDeleteClick = (service) => {
    setServiceToDelete(service);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!serviceToDelete) return;
    dispatch(deleteServiceStart());
    try {
      await servicesAPI.delete(serviceToDelete.id);
      dispatch(deleteServiceSuccess(serviceToDelete.id));
      setDeleteModalOpen(false);
      setServiceToDelete(null);
      if (selectedCustomer) fetchServices(selectedCustomer.id, page);
      else fetchServices(null, page);
    } catch (err) {
      dispatch(deleteServiceFailure(err.response?.data?.message || 'Failed to delete service'));
    }
  };

  const formatCurrency = (amount) => {
    return `PKR ${Number(amount || 0).toLocaleString()}`;
  };

  const formatDate = (dateValue) => {
    if (!dateValue) return 'N/A';
    const date = new Date(dateValue);
    return isNaN(date.getTime()) ? 'N/A' : date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const filteredServices = services.filter(s => {
    if (filterType === 'all') return true;
    const typeStr = (s.service_type || s.service_name || s.title || '').toLowerCase();
    return typeStr.includes(filterType.toLowerCase());
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
              <Wrench className="w-5 h-5" />
            </span>
            <span className="text-xs font-bold text-blue-600 uppercase tracking-wider">
              {role === 'SERVICE_CENTER' ? 'Workshop Operations Hub' : 'Service History'}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight mt-1">
            {vehicle
              ? `Service Records: ${vehicle.make} ${vehicle.model} (${vehicle.license_plate || 'N/A'})`
              : selectedCustomer
                ? `Customer Service Records: ${getFullName(selectedCustomer) || selectedCustomer.name || selectedCustomer.email}`
                : 'Service Records & Maintenance Logging'}
          </h1>
          <p className="text-xs text-slate-500 mt-1 max-w-2xl">
            {canAddOrSearch
              ? 'Log verified maintenance jobs, upload certified workshop receipts, and view complete client vehicle histories in one unified operations console.'
              : 'Review your complete digital service logbook, inspection reports, and verified mechanic receipts.'}
          </p>
        </div>

        <div className="flex items-center bg-slate-100 p-1.5 rounded-2xl border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => {
              setActiveTab('list');
              setSearchParams({});
            }}
            className={`px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === 'list'
                ? 'bg-white text-blue-700 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
              }`}
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Service Records ({services.length})</span>
          </button>

          {canAddOrSearch && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('new');
                setSearchParams({ action: 'new' });
              }}
              className={`px-4 py-2 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === 'new'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>+ Log New Service</span>
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs font-semibold text-rose-800">
          {error}
        </div>
      )}

      {activeTab === 'new' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4 animate-fadeIn">
          <div className="flex items-center justify-between pb-4 border-b border-slate-100">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Plus className="w-4 h-4 text-blue-600" />
                <span>Log New Service Record</span>
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Record parts replaced, diagnostic findings, odometer reading, and upload certified invoice.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveTab('list');
                setSearchParams({});
              }}
              className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 transition-colors"
            >
              Cancel & Back to Records
            </button>
          </div>

          <ServiceForm
            embedded={true}
            onSuccess={() => {
              setActiveTab('list');
              setSearchParams({});
              fetchServices();
            }}
          />
        </div>
      ) : (
        <div className="space-y-6">
          {canAddOrSearch && (
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Search className="w-4 h-4 text-slate-400" />
                  <span className="text-xs font-extrabold text-slate-900 uppercase tracking-wider">
                    Vehicle & Customer Quick Lookup
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { setSearchMethod('plate'); setSearchError(''); }}
                    className={`px-3 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${searchMethod === 'plate'
                        ? 'bg-blue-50 text-blue-700 border-blue-200 font-black'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    By License Plate
                  </button>
                  <button
                    type="button"
                    onClick={() => { setSearchMethod('uid'); setSearchError(''); }}
                    className={`px-3 py-1 text-xs font-bold rounded-lg border transition-colors cursor-pointer ${searchMethod === 'uid'
                        ? 'bg-blue-50 text-blue-700 border-blue-200 font-black'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                  >
                    By Customer @Username
                  </button>
                </div>
              </div>

              {searchMethod === 'plate' ? (
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="relative flex-1 w-full">
                    <Car className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchPlate}
                      onChange={(e) => setSearchPlate(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchByPlate(); } }}
                      placeholder="Enter vehicle license plate (e.g. LE-2021-998 or PK-123)..."
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSearchByPlate}
                    disabled={isSearching}
                    className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>{isSearching ? 'Searching...' : 'Locate Vehicle'}</span>
                  </button>
                  {(vehicle || selectedCustomer) && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="w-full sm:w-auto px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row items-center gap-3">
                  <div className="relative flex-1 w-full">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchUid}
                      onChange={(e) => setSearchUid(e.target.value)}
                      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchByUid(); } }}
                      placeholder="Enter customer @username..."
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-medium focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleSearchByUid}
                    disabled={isSearching}
                    className="w-full sm:w-auto px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                  >
                    {isSearching ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    <span>{isSearching ? 'Searching...' : 'Find Customer'}</span>
                  </button>
                  {(vehicle || selectedCustomer) && (
                    <button
                      type="button"
                      onClick={handleClearSearch}
                      className="w-full sm:w-auto px-3.5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer shrink-0"
                    >
                      Clear Filter
                    </button>
                  )}
                </div>
              )}

              {searchError && (
                <p className="text-xs text-rose-600 font-semibold">{searchError}</p>
              )}

              {vehicle && (
                <div className="p-3 bg-blue-50 border border-blue-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-blue-900 font-bold">
                    <Car className="w-4 h-4 text-blue-600" />
                    <span>Active Vehicle: {vehicle.make} {vehicle.model} ({vehicle.year || ''})</span>
                    <span className="font-mono bg-white px-2 py-0.5 rounded border border-blue-200 text-blue-700">
                      {vehicle.license_plate || vehicle.registration_number || 'N/A'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('new');
                      setSearchParams({ action: 'new', vehicleId: vehicle.id });
                    }}
                    className="px-3 py-1 bg-blue-600 text-white rounded-lg font-bold text-[11px] hover:bg-blue-700 cursor-pointer"
                  >
                    + Log Service for this Car
                  </button>
                </div>
              )}

              {selectedCustomer && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-2 text-emerald-900 font-bold">
                    <User className="w-4 h-4 text-emerald-600" />
                    <span>Customer: {getFullName(selectedCustomer) || selectedCustomer.name} (@{selectedCustomer.username || selectedCustomer.email})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('new');
                      setSearchParams({ action: 'new' });
                    }}
                    className="px-3 py-1 bg-emerald-600 text-white rounded-lg font-bold text-[11px] hover:bg-emerald-700 cursor-pointer"
                  >
                    + Log Service for Customer
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {[
              { key: 'all', label: 'All Services' },
              { key: 'oil', label: 'Oil & Filters' },
              { key: 'brake', label: 'Brakes & Hydraulics' },
              { key: 'diagnostic', label: 'OBD-II & Diagnostics' },
              { key: 'maintenance', label: 'General Maintenance' },
              { key: 'emergency', label: 'Roadside Rescues' },
            ].map(chip => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setFilterType(chip.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${filterType === chip.key
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
              >
                {chip.label}
              </button>
            ))}
          </div>

          {isLoading && services.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
              <Loader className="w-8 h-8 animate-spin text-blue-600" />
              <span className="text-xs font-semibold">Loading service records...</span>
            </div>
          ) : filteredServices.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-3">
              <Wrench className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-extrabold text-slate-900">No Service Records Found</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {filterType !== 'all'
                  ? 'No records match the selected service category filter.'
                  : 'No maintenance records have been logged yet.'}
              </p>
              {canAddOrSearch && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('new');
                    setSearchParams({ action: 'new' });
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors inline-flex items-center gap-1.5 cursor-pointer mt-2"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log First Service Record</span>
                </button>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Service Date</th>
                      <th className="py-3 px-4">Vehicle Particulars</th>
                      <th className="py-3 px-4">Service Procedure</th>
                      <th className="py-3 px-4">Odometer</th>
                      <th className="py-3 px-4">Workshop / Tech</th>
                      <th className="py-3 px-4 text-right">Cost (PKR)</th>
                      <th className="py-3 px-4 text-center">Invoice</th>
                      <th className="py-3 px-4 text-center">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                    {filteredServices.map(service => {
                      const vName = service.vehicle?.make
                        ? `${service.vehicle.make} ${service.vehicle.model || ''}`
                        : (service.vehicle_make ? `${service.vehicle_make} ${service.vehicle_model || ''}` : 'Vehicle');
                      const vPlate = service.vehicle?.license_plate || service.vehicle_plate || service.vehicle_registration || 'N/A';
                      const tech = service.technician_name || service.assigned_member_name || service.service_center_name || 'Certified Tech';

                      return (
                        <tr key={service.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                              <Calendar className="w-3.5 h-3.5 text-slate-400" />
                              <span>{formatDate(service.service_date || service.created_at)}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 font-semibold text-slate-900">
                            <div>
                              <span>{vName}</span>
                              <span className="ml-2 font-mono text-[10px] bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 text-slate-700">
                                {vPlate}
                              </span>
                            </div>
                            {service.customer_name && (
                              <span className="text-[10px] text-slate-400 block font-normal">
                                Customer: {service.customer_name}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="font-bold text-slate-800 block">
                              {service.service_type || service.title || 'General Maintenance'}
                            </span>
                            {service.notes && (
                              <span className="text-[11px] text-slate-400 truncate max-w-xs block">
                                {service.notes}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 font-mono text-slate-600">
                            {service.mileage ? `${Number(service.mileage).toLocaleString()} km` : '—'}
                          </td>

                          <td className="py-3.5 px-4 text-slate-600">
                            <div className="flex items-center gap-1">
                              <Building2 className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate max-w-[140px]">{tech}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4 text-right font-black text-slate-900">
                            {formatCurrency(service.cost)}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            {service.invoice_url ? (
                              <a
                                href={service.invoice_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold transition-colors"
                              >
                                <FileDown className="w-3 h-3" />
                                <span>PDF</span>
                              </a>
                            ) : (
                              <span className="text-slate-300 text-[11px]">No file</span>
                            )}
                          </td>

                          <td className="py-3.5 px-4 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <Link
                                to={`/dashboard/services/${service.id}`}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 transition-colors"
                                title="View Details"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </Link>
                              {isAdmin && (
                                <>
                                  <Link
                                    to={`/dashboard/services/${service.id}/edit`}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 transition-colors"
                                    title="Edit Record"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </Link>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteClick(service)}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Delete Record"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {totalPages > 1 && (
                <div className="p-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 font-semibold">
                  <button
                    type="button"
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                    disabled={page === 1}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    Previous
                  </button>
                  <span>Page {page} of {totalPages}</span>
                  <button
                    type="button"
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                    disabled={page === totalPages}
                    className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 disabled:opacity-40 transition-colors cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>
          )}

        </div>
      )}

      <Modal isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Delete Service Record" size="sm">
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Are you sure you want to permanently delete this service record? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="px-3.5 py-2 text-xs font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700 shadow-xs"
            >
              Delete Record
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
};

export default Services;
