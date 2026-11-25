import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Link, useNavigate, Navigate, useSearchParams } from 'react-router-dom';
import {
  Car,
  Plus,
  Search,
  ArrowRightLeft,
  Eye,
  Edit3,
  Trash2,
  Gauge,
  Fuel,
  ShieldCheck,
  FileText,
  Wrench,
  Calendar,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  User,
  Hash,
  X,
  Sparkles,
  RotateCcw
} from 'lucide-react';
import { vehiclesAPI } from '../vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import { useSocket } from '../../../hooks/useSocket';
import { getFullName } from '../../../utils/nameUtils';
import { useSelectedCustomer } from '../../../contexts/CustomerContext';
import {
  fetchVehiclesStart, fetchVehiclesSuccess, fetchVehiclesFailure,
  deleteVehicleStart, deleteVehicleSuccess, deleteVehicleFailure,
} from '../vehiclesSlice';
import Modal from '../../../components/common/Modal';

export default function Vehicles() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { vehicles, isLoading, error, totalCount, totalPages, itemsPerPage } = useSelector((state) => state.vehicles);
  const { user } = useSelector((state) => state.auth);
  const { selectedCustomer, selectCustomer, clearCustomer } = useSelectedCustomer();

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [vehicleToDelete, setVehicleToDelete] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState('all'); 
  const [searchMethod, setSearchMethod] = useState('plate'); 

  const [searchQuery, setSearchQuery] = useState('');
  const [searchedUser, setSearchedUser] = useState(null);
  const [searchError, setSearchError] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [copiedVin, setCopiedVin] = useState(null);

  const [page, setPage] = useState(1);
  const limit = itemsPerPage || 12;

  const { socket } = useSocket();

  const role = String(user?.role || '').toUpperCase();
  const canManageVehicles = ['ADMIN', 'SUPER_ADMIN', 'SERVICE_CENTER'].includes(role);
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(role);
  const isOwner = ['OWNER', 'USER', 'CUSTOMER'].includes(role);
  const isService = role === 'SERVICE_CENTER';
  const activeCustomer = searchedUser || selectedCustomer;
  const emptyResult = useMemo(() => ({ vehicles: [], total: 0, page: 1, limit: 12, totalPages: 0 }), []);

  useEffect(() => {
    const param = searchParams.get('username') || searchParams.get('uid') || searchParams.get('owner_id');
    if (param && !searchedUser && !selectedCustomer) {
      const clean = param.trim().replace(/^@/, '');
      usersAPI.getByUsername(clean).then(u => {
        if (u?.id) {
          setSearchedUser(u);
          if (selectCustomer) selectCustomer(u);
        }
      }).catch(() => {
        usersAPI.getById(clean).then(u => {
          if (u?.id) {
            setSearchedUser(u);
            if (selectCustomer) selectCustomer(u);
          }
        }).catch(() => { });
      });
    }
  }, [searchParams, searchedUser, selectedCustomer, selectCustomer]);

  const fetchVehicles = useCallback(async (targetOwnerId = null) => {
    dispatch(fetchVehiclesStart());
    try {
      let data;
      const ownerToFetch = targetOwnerId || activeCustomer?.id;
      if (ownerToFetch) {
        data = await vehiclesAPI.getAll({ page, limit, owner_id: ownerToFetch });
      } else if (isOwner || isAdmin) {
        data = await vehiclesAPI.getAll({ page, limit });
      } else {
        data = { vehicles: [], total: 0, page, limit, totalPages: 0 };
      }
      dispatch(fetchVehiclesSuccess(data));
    } catch (err) {
      dispatch(fetchVehiclesFailure(err.response?.data?.message || 'Failed to fetch vehicles'));
    }
  }, [dispatch, page, limit, isOwner, isAdmin, activeCustomer?.id]);

  useEffect(() => {
    if (activeCustomer?.id) {
      fetchVehicles(activeCustomer.id);
    } else if (isOwner || isAdmin) {
      fetchVehicles();
    } else {
      dispatch(fetchVehiclesSuccess(emptyResult));
    }
  }, [activeCustomer?.id, isOwner, isAdmin, fetchVehicles, dispatch, emptyResult]);

  useEffect(() => {
    if (!socket || !user) return;
    if (canManageVehicles) socket.emit('join-admin');
    else if (isOwner) socket.emit('join-user', user.id);

    const handleVehicleEvent = () => {
      if (activeCustomer?.id) fetchVehicles(activeCustomer.id);
      else if (isOwner || isAdmin) fetchVehicles();
    };

    socket.on('vehicle:created', handleVehicleEvent);
    socket.on('vehicle:transferred', handleVehicleEvent);
    return () => {
      socket.off('vehicle:created', handleVehicleEvent);
      socket.off('vehicle:transferred', handleVehicleEvent);
    };
  }, [socket, user, canManageVehicles, activeCustomer?.id, isOwner, isAdmin, fetchVehicles]);

  const filteredVehicles = useMemo(() => {
    let list = Array.isArray(vehicles) ? vehicles : [];

    if (filterType !== 'all') {
      list = list.filter(v => (v.engine_type || '').toLowerCase().includes(filterType.toLowerCase()));
    }

    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase().trim();
    return list.filter(v =>
      v.make?.toLowerCase().includes(term) ||
      v.model?.toLowerCase().includes(term) ||
      v.license_plate?.toLowerCase().includes(term) ||
      v.registration_number?.toLowerCase().includes(term) ||
      v.vin?.toLowerCase().includes(term) ||
      String(v.year).includes(term)
    );
  }, [vehicles, searchTerm, filterType]);

  const stats = useMemo(() => {
    const list = Array.isArray(vehicles) ? vehicles : [];
    const totalMileage = list.reduce((sum, v) => sum + (Number(v.mileage) || 0), 0);
    const hybridOrEv = list.filter(v => {
      const eng = (v.engine_type || '').toLowerCase();
      return eng.includes('hybrid') || eng.includes('electric') || eng.includes('ev');
    }).length;

    return {
      count: list.length,
      totalMileage,
      hybridOrEv
    };
  }, [vehicles]);

  const handleServiceSearch = async (e) => {
    e?.preventDefault?.();
    const query = searchQuery.trim();
    if (!query) {
      setSearchError('Please enter a search query');
      return;
    }

    setIsSearching(true);
    setSearchError('');

    try {
      if (searchMethod === 'uid') {
        const clean = query.replace(/^@/, '');
        let userData;
        try {
          userData = await usersAPI.getByUsername(clean);
        } catch {
          userData = await usersAPI.getById(clean);
        }
        if (userData?.id) {
          setSearchedUser(userData);
          if (selectCustomer) selectCustomer(userData);
          setPage(1);
          await fetchVehicles(userData.id);
        } else {
          setSearchError(`Customer "${query}" not found`);
          dispatch(fetchVehiclesSuccess(emptyResult));
        }
      } else if (searchMethod === 'vin') {
        const vehicle = await vehiclesAPI.searchByVin(query);
        if (vehicle) {
          dispatch(fetchVehiclesSuccess({ vehicles: [vehicle], total: 1, page: 1, limit: 1, totalPages: 1 }));
          setSearchedUser(null);
        } else {
          setSearchError('No vehicle found matching this VIN');
          dispatch(fetchVehiclesSuccess(emptyResult));
        }
      } else if (searchMethod === 'plate') {
        const res = await vehiclesAPI.getAll({ page: 1, limit: 20, search: query, license_plate: query });
        const list = res.vehicles || (Array.isArray(res) ? res : []);
        if (list.length > 0) {
          dispatch(fetchVehiclesSuccess({ vehicles: list, total: list.length, page: 1, limit: 20, totalPages: 1 }));
          setSearchedUser(null);
        } else {
          setSearchError(`No vehicles found matching plate or registration "${query}"`);
          dispatch(fetchVehiclesSuccess(emptyResult));
        }
      } else if (searchMethod === 'name') {
        const res = await usersAPI.getAll({ search: query, limit: 1 });
        const usersList = res.users || (Array.isArray(res) ? res : []);
        if (usersList.length > 0) {
          const targetUser = usersList[0];
          setSearchedUser(targetUser);
          if (selectCustomer) selectCustomer(targetUser);
          setPage(1);
          await fetchVehicles(targetUser.id);
        } else {
          setSearchError(`No customer found matching name "${query}"`);
          dispatch(fetchVehiclesSuccess(emptyResult));
        }
      }
    } catch (err) {
      setSearchError(err.response?.data?.message || 'Search failed. Please verify the query.');
      dispatch(fetchVehiclesSuccess(emptyResult));
    } finally {
      setIsSearching(false);
    }
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    setSearchedUser(null);
    if (clearCustomer) clearCustomer();
    setSearchError('');
    setPage(1);
    if (isAdmin || isOwner) {
      fetchVehicles();
    } else {
      dispatch(fetchVehiclesSuccess(emptyResult));
    }
  };

  const copyVinToClipboard = (vin) => {
    if (!vin) return;
    navigator.clipboard.writeText(vin);
    setCopiedVin(vin);
    setTimeout(() => setCopiedVin(null), 2500);
  };

  const handleDeleteClick = (vehicle) => {
    setVehicleToDelete(vehicle);
    setDeleteModalOpen(true);
  };

  const confirmDelete = async () => {
    if (!vehicleToDelete) return;
    dispatch(deleteVehicleStart());
    try {
      await vehiclesAPI.delete(vehicleToDelete.id);
      dispatch(deleteVehicleSuccess(vehicleToDelete.id));
      setDeleteModalOpen(false);
      setVehicleToDelete(null);
      if (activeCustomer?.id) fetchVehicles(activeCustomer.id);
      else if (isOwner || isAdmin) fetchVehicles();
    } catch (err) {
      dispatch(deleteVehicleFailure(err.response?.data?.message || 'Failed to delete vehicle'));
    }
  };

  const goToPage = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) setPage(newPage);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-blue-50 text-blue-700">
              <Car className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-black text-slate-900 tracking-tight">
              {isOwner ? 'My Vehicles' : 'Customer Vehicle Operations Hub'}
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {isOwner
              ? 'View all your registered cars, check their mileage, and view service history'
              : 'Targeted vehicle search by license plate, VIN, or customer account context'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {isService && (
            <Link
              to="/dashboard/vehicles/new"
              state={activeCustomer ? { owner_id: activeCustomer.id, owner_name: getFullName(activeCustomer) } : undefined}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Register Vehicle for Customer</span>
            </Link>
          )}

          {(canManageVehicles || isOwner) && (
            <Link
              to="/dashboard/vehicles/transfer"
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>Transfer Car</span>
            </Link>
          )}
        </div>
      </div>

      {(isAdmin || isService) && (
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
            <div>
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Targeted Vehicle & Customer Lookup
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Quickly locate customer vehicles by license plate, VIN, @username, or account name
              </p>
            </div>
            <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
              {[
                { id: 'plate', label: 'License Plate' },
                { id: 'vin', label: 'VIN' },
                { id: 'uid', label: 'Customer @username' },
                { id: 'name', label: 'Account Name' }
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setSearchMethod(tab.id);
                    setSearchError('');
                  }}
                  className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${searchMethod === tab.id
                      ? 'bg-white text-blue-600 shadow-2xs font-black'
                      : 'text-slate-600 hover:text-slate-900'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleServiceSearch} className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={
                  searchMethod === 'plate'
                    ? 'Enter license plate or registration (e.g. ABC-123)...'
                    : searchMethod === 'vin'
                      ? 'Enter 17-character VIN...'
                      : searchMethod === 'uid'
                        ? 'Enter customer username...'
                        : 'Enter customer full name...'
                }
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
              />
            </div>
            <button
              type="submit"
              disabled={isSearching || !searchQuery.trim()}
              className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {isSearching ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Search className="w-3.5 h-3.5" />
              )}
              <span>Search</span>
            </button>
            {(searchQuery || searchedUser || activeCustomer) && (
              <button
                type="button"
                onClick={handleClearSearch}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer whitespace-nowrap"
              >
                Reset
              </button>
            )}
          </form>

          {searchError && (
            <p className="text-xs font-semibold text-rose-600">{searchError}</p>
          )}
        </div>
      )}

      {activeCustomer && (
        <div className="bg-blue-50/80 border border-blue-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center shrink-0">
              {activeCustomer.username ? `@${activeCustomer.username.charAt(0).toUpperCase()}` : (activeCustomer.name || 'C').charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-blue-900">
                  {getFullName(activeCustomer) || activeCustomer.name || activeCustomer.email}
                </span>
                {activeCustomer.username && (
                  <span className="text-[11px] font-mono text-blue-600 bg-blue-100 px-1.5 py-0.5 rounded-md font-semibold">
                    @{activeCustomer.username}
                  </span>
                )}
              </div>
              <p className="text-[11px] text-blue-700/80 mt-0.5">
                Active customer context: displaying {filteredVehicles.length} {filteredVehicles.length === 1 ? 'vehicle' : 'vehicles'} registered to this customer
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClearSearch}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Clear Context
            </button>
          </div>
        </div>
      )}

      {(isOwner || isAdmin) && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              {activeCustomer ? 'Customer Vehicles' : 'Vehicles In Registry'}
            </span>
            <div className="text-2xl font-black text-slate-900">
              {stats.count}
            </div>
            <span className="text-[11px] text-emerald-600 font-semibold flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>All Registered & Verified</span>
            </span>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Cumulative Fleet Mileage
            </span>
            <div className="text-2xl font-black text-slate-900">
              {stats.totalMileage.toLocaleString()} km
            </div>
            <span className="text-[11px] text-slate-500 font-medium block">
              Tracked across service records
            </span>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-1">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
              Eco & Hybrid Drivetrains
            </span>
            <div className="text-2xl font-black text-blue-600">
              {stats.hybridOrEv}
            </div>
            <span className="text-[11px] text-slate-500 font-medium block">
              Hybrid / EV platforms
            </span>
          </div>
        </div>
      )}

      {(isOwner || isAdmin) && (
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
          <div className="flex flex-col sm:flex-row gap-3">

            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by make, model, license plate, year, or VIN..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
              {[
                { id: 'all', label: 'All Engines' },
                { id: 'petrol', label: 'Petrol' },
                { id: 'hybrid', label: 'Hybrid' },
                { id: 'diesel', label: 'Diesel' },
                { id: 'electric', label: 'EV' }
              ].map(f => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setFilterType(f.id)}
                  className={`px-3 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${filterType === f.id
                      ? 'bg-slate-900 text-white shadow-2xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                    }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

          </div>
        </div>
      )}

      {isLoading && vehicles.length === 0 ? (
        <div className="py-16 text-center text-slate-400 space-y-2">
          <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-semibold">Loading vehicle garage data...</p>
        </div>
      ) : filteredVehicles.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <Car className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-extrabold text-slate-900">
            {activeCustomer
              ? `No Vehicles Found for ${getFullName(activeCustomer) || activeCustomer.username || 'Customer'}`
              : searchTerm || filterType !== 'all'
                ? 'No Vehicles Matching Filters'
                : !isOwner && !searchedUser
                  ? 'No Vehicles Found'
                  : 'Your Garage Registry is Empty'}
          </h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {activeCustomer
              ? `There are no vehicles currently registered under this customer's account.`
              : searchTerm || filterType !== 'all'
                ? 'No vehicles match your active search terms or filter criteria.'
                : isAdmin || isService
                  ? 'No vehicles match your query in the registry. Use the targeted lookup bar above to search by plate, VIN, or account.'
                  : 'Your garage registry is empty. Vehicles are added and verified by authorized service centers during your service visits, or transferred upon purchase.'}
          </p>

          {isService && !searchTerm && (
            <div className="pt-2">
              <Link
                to="/dashboard/vehicles/new"
                state={activeCustomer ? { owner_id: activeCustomer.id, owner_name: getFullName(activeCustomer) } : undefined}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Register Vehicle for Customer</span>
              </Link>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredVehicles.map((vehicle) => {
              const plate = vehicle.license_plate || vehicle.registration_number || 'N/A';
              const mileage = Number(vehicle.mileage) || 0;
              const isCopied = copiedVin === vehicle.vin;

              return (
                <div
                  key={vehicle.id}
                  className="bg-white rounded-2xl border border-slate-200 hover:border-slate-300 shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between overflow-hidden group"
                >

                  <div className="p-5 space-y-4">

                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h3 className="text-base font-black text-slate-900 tracking-tight truncate">
                          {vehicle.make} {vehicle.model}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-mono mt-0.5">
                          <span>{vehicle.year || 2022}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 font-semibold font-sans">Road Ready</span>
                        </div>
                      </div>

                      <div className="px-2.5 py-1 rounded-lg bg-slate-950 text-white font-mono font-black text-xs tracking-wider border border-slate-700 shadow-xs shrink-0 select-all">
                        {plate}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs">

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-400 font-medium text-[10px] uppercase tracking-wider">
                          <Gauge className="w-3.5 h-3.5 text-blue-600" />
                          <span>Mileage</span>
                        </div>
                        <div className="font-extrabold text-slate-900">
                          {mileage.toLocaleString()} km
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                        <div className="flex items-center gap-1.5 text-slate-400 font-medium text-[10px] uppercase tracking-wider">
                          <Fuel className="w-3.5 h-3.5 text-amber-600" />
                          <span>Engine</span>
                        </div>
                        <div className="font-extrabold text-slate-900 truncate">
                          {vehicle.engine_type || 'Petrol Engine'}
                        </div>
                      </div>

                    </div>

                    {vehicle.vin && (
                      <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50/80 border border-slate-100 text-[11px] font-mono text-slate-600">
                        <div className="truncate flex items-center gap-1">
                          <Hash className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{vehicle.vin}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyVinToClipboard(vehicle.vin)}
                          className="ml-2 text-slate-400 hover:text-blue-600 p-1 transition-colors cursor-pointer shrink-0"
                          title="Copy VIN"
                        >
                          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    )}

                  </div>

                  <div className="p-3.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/dashboard/vehicles/${vehicle.id}`}
                      className="px-3 py-1.5 bg-white hover:bg-slate-100 text-slate-800 font-bold rounded-xl border border-slate-200 transition-colors flex items-center gap-1.5 shadow-2xs"
                    >
                      <Eye className="w-3.5 h-3.5 text-slate-500" />
                      <span>View Details</span>
                    </Link>

                    <div className="flex items-center gap-1">
                      {(isOwner || canManageVehicles) && (
                        <Link
                          to={`/dashboard/services/new?vehicle_id=${vehicle.id}`}
                          className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-600 transition-colors"
                          title="Log Service"
                        >
                          <Wrench className="w-4 h-4" />
                        </Link>
                      )}

                      {canManageVehicles && (
                        <>
                          <Link
                            to={`/dashboard/vehicles/${vehicle.id}/edit`}
                            className="p-1.5 rounded-xl hover:bg-slate-200 text-slate-600 transition-colors"
                            title="Edit Vehicle"
                          >
                            <Edit3 className="w-4 h-4" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleDeleteClick(vehicle)}
                            className="p-1.5 rounded-xl hover:bg-rose-100 text-rose-600 transition-colors cursor-pointer"
                            title="Delete Vehicle"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                </div>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-4 border-t border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => goToPage(page - 1)}
                disabled={page === 1}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Previous</span>
              </button>

              <span className="font-semibold text-slate-600">
                Page {page} of {totalPages} ({totalCount} total vehicles)
              </span>

              <button
                type="button"
                onClick={() => goToPage(page + 1)}
                disabled={page === totalPages}
                className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 font-bold flex items-center gap-1 transition-colors cursor-pointer"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </>
      )}

      <Modal isOpen={deleteModalOpen} onClose={() => setDeleteModalOpen(false)} title="Delete Vehicle" size="sm">
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Are you sure you want to delete <strong className="text-slate-900">{vehicleToDelete?.make} {vehicleToDelete?.model}</strong> ({vehicleToDelete?.license_plate || vehicleToDelete?.registration_number || 'Vehicle'})? This action will permanently remove all associated service log records.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 text-xs">
            <button
              type="button"
              onClick={() => setDeleteModalOpen(false)}
              className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold transition-colors cursor-pointer shadow-xs"
            >
              Delete Vehicle
            </button>
          </div>
        </div>
      </Modal>

    </div>
  );
}
