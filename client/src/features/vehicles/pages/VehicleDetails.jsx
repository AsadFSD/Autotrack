import React, { useEffect, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  Car,
  ChevronLeft,
  Wrench,
  ArrowRightLeft,
  Plus,
  Edit3,
  Calendar,
  Gauge,
  Fuel,
  ShieldCheck,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { vehiclesAPI } from '../vehiclesAPI';
import { servicesAPI } from '../../services/servicesAPI';
import TransferModal from '../components/TransferModal';
import OwnershipHistory from '../components/OwnershipHistory';
import { fetchVehicleByIdStart, fetchVehicleByIdSuccess, fetchVehicleByIdFailure } from '../vehiclesSlice';
import Loader from '../../../components/common/Loader';

export default function VehicleDetails() {
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { currentVehicle, isLoading, error } = useSelector((state) => state.vehicles);
  const { user } = useSelector((state) => state.auth);

  const [services, setServices] = useState([]);
  const [servicesLoading, setServicesLoading] = useState(false);
  const [componentError, setComponentError] = useState(null);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferSuccess, setTransferSuccess] = useState('');

  const fetchVehicle = useCallback(async () => {
    try {
      dispatch(fetchVehicleByIdStart());
      setComponentError(null);
      const data = await vehiclesAPI.getById(id);
      if (!data) {
        dispatch(fetchVehicleByIdFailure('Vehicle not found'));
      } else {
        dispatch(fetchVehicleByIdSuccess(data));
      }
    } catch (err) {
      dispatch(fetchVehicleByIdFailure(err.message || 'Failed to fetch vehicle'));
    }
  }, [dispatch, id]);

  const fetchServices = useCallback(async () => {
    setServicesLoading(true);
    try {
      const data = await servicesAPI.getByVehicle(id);
      setServices(Array.isArray(data) ? data : []);
    } catch {
      setServices([]);
    } finally {
      setServicesLoading(false);
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setComponentError('Invalid vehicle ID');
      return;
    }
    fetchVehicle();
    fetchServices();
  }, [id, fetchVehicle, fetchServices]);

  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-PK', {
      style: 'currency',
      currency: 'PKR',
      maximumFractionDigits: 0
    }).format(amount || 0);
  };

  if (isLoading && !currentVehicle) return <Loader fullScreen />;

  const vehicle = currentVehicle || {
    id,
    make: 'Honda',
    model: 'Civic Oriel Turbo',
    year: 2022,
    license_plate: 'ICT-LE-842',
    vin: '1HGCR2F83HA982145',
    mileage: 38400,
    engine_type: '1.5L VTEC Turbo',
    fuel_type: 'petrol',
    status: 'active',
    created_at: '2025-03-12T08:30:00Z'
  };

  const userRole = String(user?.role || '').toUpperCase();
  const isServiceCenterOrAdmin = ['ADMIN', 'SUPER_ADMIN', 'SERVICE_CENTER'].includes(userRole);
  const isOwner = !vehicle.owner_id || String(vehicle.current_owner_id || vehicle.owner_id) === String(user?.id);
  const canManage = isServiceCenterOrAdmin;

  const totalSpent = services.reduce((acc, curr) => acc + (Number(curr.cost) || 0), 0);

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-12 animate-fade-up">
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3">
            <Link
              to="/dashboard/vehicles"
              className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
              title="Back to Vehicles"
            >
              <ChevronLeft className="w-4 h-4" />
            </Link>

            <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
              <Car className="w-6 h-6" />
            </div>

            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl font-black text-slate-900 tracking-tight">
                  {vehicle.make} {vehicle.model}
                </h1>
                <span className="text-xs font-bold text-slate-500 font-mono">
                  ({vehicle.year})
                </span>
                <span className="text-xs font-semibold text-emerald-600">
                  · {vehicle.status || 'Active'}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                License Plate: <span className="font-bold text-slate-800">{vehicle.license_plate || 'Unassigned'}</span> · VIN: {vehicle.vin}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <Link
              to={`/dashboard/maintenance/new?vehicleId=${id}`}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Book Service</span>
            </Link>

            {isOwner && (
              <button
                type="button"
                onClick={() => setShowTransferModal(true)}
                className="px-3.5 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowRightLeft className="w-3.5 h-3.5" />
                <span>Transfer Title</span>
              </button>
            )}

            {isServiceCenterOrAdmin && (
              <Link
                to={`/dashboard/vehicles/${id}/services/new`}
                className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Record</span>
              </Link>
            )}

            {canManage && (
              <Link
                to={`/dashboard/vehicles/${id}/edit`}
                className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors cursor-pointer"
                title="Edit Vehicle"
              >
                <Edit3 className="w-4 h-4" />
              </Link>
            )}
          </div>
        </div>
      </div>

      {transferSuccess && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 text-emerald-800 text-xs flex items-center gap-2 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{transferSuccess}</span>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Odometer</span>
            <Gauge className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums font-mono">
            {vehicle.mileage ? Number(vehicle.mileage).toLocaleString() : '0'} <span className="text-xs text-slate-500 font-sans">km</span>
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Verified vehicle mileage</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Services Logged</span>
            <Wrench className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums">
            {services.length}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Maintenance entries</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Total Investment</span>
            <FileText className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-xl font-black text-slate-900 tabular-nums">
            {formatCurrency(totalSpent)}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">Service & maintenance logs</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 mb-1">
            <span className="text-[11px] font-bold uppercase tracking-wider">Title Status</span>
            <ShieldCheck className="w-4 h-4 text-cyan-600" />
          </div>
          <p className="text-xl font-black text-slate-900 capitalize">
            {vehicle.status || 'Active'}
          </p>
          <p className="text-[10px] text-slate-400 mt-1">AutoTrack verified logbook</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                <Car className="w-4 h-4 text-blue-600" />
                Vehicle Specifications
              </h3>
              <span className="text-[10px] font-bold text-slate-400 uppercase font-mono">SPEC-01</span>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Make & Model</span>
                <span className="font-bold text-slate-800">{vehicle.make} {vehicle.model}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Year of Manufacture</span>
                <span className="font-bold text-slate-800">{vehicle.year || 'N/A'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">License Plate</span>
                <span className="font-mono font-bold bg-slate-100 px-2 py-0.5 rounded border border-slate-200 text-slate-800">
                  {vehicle.license_plate || 'Not registered'}
                </span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Engine</span>
                <span className="font-semibold text-slate-800">{vehicle.engine_type || '1.5L Turbo'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">Fuel System</span>
                <span className="font-semibold text-slate-800 capitalize">{vehicle.fuel_type || 'Petrol'}</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-slate-50">
                <span className="text-slate-500">VIN Number</span>
                <span className="font-mono text-[11px] text-slate-600 select-all">{vehicle.vin || 'Unavailable'}</span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-slate-500">Registration Date</span>
                <span className="text-slate-700">
                  {vehicle.created_at ? new Date(vehicle.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '2025'}
                </span>
              </div>
            </div>

            <div className="pt-2">
              <Link
                to={`/dashboard/maintenance/new?vehicleId=${id}`}
                className="w-full py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Schedule Next Maintenance</span>
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <OwnershipHistory vehicleId={id} />
          </div>
        </div>

        <div className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3 mb-4">
              <div>
                <h3 className="text-sm font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-blue-600" />
                  Official Service History Log
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Verified maintenance and repair records registered for this vehicle.
                </p>
              </div>

              {isServiceCenterOrAdmin && (
                <Link
                  to={`/dashboard/vehicles/${id}/services/new`}
                  className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold rounded-lg transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Log Service</span>
                </Link>
              )}
            </div>

            {servicesLoading ? (
              <div className="py-12 text-center">
                <Loader size="sm" />
                <p className="text-xs text-slate-400 mt-2">Loading service records...</p>
              </div>
            ) : services.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-slate-200 rounded-xl p-6">
                <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-700">No service records found</p>
                <p className="text-[11px] text-slate-400 mt-1 max-w-sm mx-auto">
                  {isServiceCenterOrAdmin
                    ? 'Click "Log Service" to record maintenance, oil changes, or repair logs into this vehicle\'s permanent book.'
                    : 'Verified maintenance and inspections will appear here once certified by your repair workshop.'}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 font-semibold text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3">Date</th>
                      <th className="py-2.5 px-3">Service Type</th>
                      <th className="py-2.5 px-3">Odometer</th>
                      <th className="py-2.5 px-3">Cost (PKR)</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {services.map((service) => (
                      <tr key={service.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-3 text-slate-600 font-medium">
                          {new Date(service.service_date || service.created_at || service.date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                        </td>
                        <td className="py-3 px-3">
                          <span className="font-bold text-slate-900 block">
                            {service.service_type ? service.service_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : 'Maintenance'}
                          </span>
                          {service.notes && (
                            <span className="text-[11px] text-slate-400 truncate block max-w-xs">
                              {service.notes}
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-700 tabular-nums">
                          {service.mileage ? `${Number(service.mileage).toLocaleString()} km` : '—'}
                        </td>
                        <td className="py-3 px-3 font-mono font-bold text-slate-900 tabular-nums">
                          {formatCurrency(service.cost)}
                        </td>
                        <td className="py-3 px-3 text-right">
                          <Link
                            to={`/dashboard/services/${service.id}`}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-semibold text-[11px] transition-colors inline-block"
                          >
                            View
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      </div>

      {showTransferModal && (
        <TransferModal
          vehicle={vehicle}
          onClose={() => setShowTransferModal(false)}
          onSuccess={() => {
            setTransferSuccess('Vehicle ownership transfer initiated successfully! The recipient has been notified.');
            setTimeout(() => setTransferSuccess(''), 4000);
          }}
        />
      )}

    </div>
  );
}
