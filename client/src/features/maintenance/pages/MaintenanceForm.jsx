import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Wrench,
  Car,
  Calendar,
  ArrowLeft,
  Clock,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  FileText,
  Building2,
  Navigation,
  Droplets,
  Disc,
  RotateCw,
  Wind,
  Battery,
  Search,
  PenTool,
  User,
  UserCheck
} from 'lucide-react';
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { usersAPI } from '../../users/usersAPI';
import { useAuth } from '../../../hooks/useAuth';
import { calculateHaversineDistance, calculateServiceCharges, getServiceChargeBadge } from '../../../utils/serviceCharges';
import PaymentModal from '../../../components/payment/PaymentModal';
import { motion } from 'framer-motion';

const COMMON_SERVICES = [
  { label: 'Oil Change', value: 'oil_change', icon: Droplets },
  { label: 'Brake Check', value: 'brake_check', icon: Disc },
  { label: 'Tyre Rotation', value: 'tire_rotation', icon: RotateCw },
  { label: 'AC Service', value: 'ac_service', icon: Wind },
  { label: 'Battery Check', value: 'battery_check', icon: Battery },
  { label: 'Inspection', value: 'inspection', icon: Search },
];

export default function MaintenanceForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedCenterId = searchParams.get('centerId');
  const preselectedServiceName = searchParams.get('service');
  const preselectedPrice = searchParams.get('price');
  const preselectedDesc = searchParams.get('desc');
  const preselectedVehicleId = searchParams.get('vehicleId');

  const { user } = useAuth();
  const isEdit = !!id;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [vehicles, setVehicles] = useState([]);
  const [nearbyServiceCenters, setNearbyServiceCenters] = useState([]);
  const [selectedCenterDetails, setSelectedCenterDetails] = useState(null);
  const [selectedMenuItem, setSelectedMenuItem] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [fetchingCenters, setFetchingCenters] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);

  const [customerUsernameInput, setCustomerUsernameInput] = useState(searchParams.get('username') || '');
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [searchingCustomer, setSearchingCustomer] = useState(false);
  const [customerSearchError, setCustomerSearchError] = useState('');

  const [form, setForm] = useState({
    vehicle_id: '',
    service_type: 'oil_change',
    custom_service_type: '',
    daily_usage_km: '35',
    interval_miles: '5000',
    description: '',
    assigned_service_center: '',
    scheduled_date: new Date().toISOString().split('T')[0],
    scheduled_time: '10:00',
  });

  const normalizedRole = String(user?.role || '').toUpperCase();
  const isServiceUser = ['SERVICE_CENTER', 'MECHANIC', 'ADMIN'].includes(normalizedRole);
  const isOwner = normalizedRole === 'OWNER';

  const handleSearchCustomer = async (e) => {
    if (e) e.preventDefault();
    const clean = customerUsernameInput.trim().replace(/^@/, '');
    if (!clean) {
      setCustomerSearchError('Please enter a customer @username.');
      return;
    }
    setSearchingCustomer(true);
    setCustomerSearchError('');
    try {
      const foundUser = await usersAPI.getByUsername(clean);
      if (!foundUser) {
        setCustomerSearchError(`No customer account found matching @${clean}.`);
        setSelectedCustomer(null);
        setVehicles([]);
        setForm(prev => ({ ...prev, vehicle_id: '' }));
        return;
      }
      setSelectedCustomer(foundUser);
      const res = await vehiclesAPI.searchByOwner(foundUser.id);
      const list = Array.isArray(res?.vehicles) ? res.vehicles : (Array.isArray(res) ? res : []);
      setVehicles(list);
      if (list.length > 0) {
        setForm(prev => ({ ...prev, vehicle_id: list[0].id }));
      } else {
        setForm(prev => ({ ...prev, vehicle_id: '' }));
      }
    } catch (err) {
      setCustomerSearchError(err.response?.data?.message || `No customer found matching @${clean}.`);
      setSelectedCustomer(null);
      setVehicles([]);
      setForm(prev => ({ ...prev, vehicle_id: '' }));
    } finally {
      setSearchingCustomer(false);
    }
  };

  useEffect(() => {
    const centerId = preselectedCenterId || form.assigned_service_center;
    if (centerId) {
      if (preselectedCenterId && form.assigned_service_center !== preselectedCenterId) {
        setForm(prev => ({ ...prev, assigned_service_center: preselectedCenterId }));
      }

      serviceCentersAPI.getById(centerId)
        .then((center) => {
          if (center) {
            const menu = Array.isArray(center.services_menu) && center.services_menu.length > 0
              ? center.services_menu
              : [
                { name: 'Periodic General Service & Oil Change', price: 3500, duration: '45 mins', description: 'Engine oil replacement, oil filter renewal, 25-point multipoint safety health check.' },
                { name: 'Brake Inspection & Pad Replacement', price: 4000, duration: '60 mins', description: 'Front & rear brake disc inspection, caliper servicing, pad change, and hydraulic brake fluid check.' },
                { name: 'Comprehensive Computer Diagnostics', price: 1500, duration: '30 mins', description: 'Full OBD-II ECU diagnostic scanner check, fault code clearance, sensor livestreams.' },
                { name: 'Complete AC Service & Gas Recharge', price: 3200, duration: '45 mins', description: 'Cooling coil cleaning, compressor check, condenser flush, and R134a refrigerant top-up.' },
                { name: 'Wheel Alignment & Computer Balancing', price: 2000, duration: '40 mins', description: 'Laser 4-wheel alignment, camber/caster correction, and high-speed dynamic wheel balancing.' },
                { name: 'Suspension & Steering Overhaul', price: 5500, duration: '90 mins', description: 'Bushings, tie rod ends, ball joints, and shock absorber inspection with road test.' },
                { name: 'Complete Vehicle Health Check & Tuning', price: 4500, duration: '75 mins', description: 'Spark plugs, throttle body cleaning, air filter, fuel system check, and electrical testing.' }
              ];
            const enrichedCenter = { ...center, services_menu: menu };
            setSelectedCenterDetails(enrichedCenter);
            setNearbyServiceCenters((prev) => {
              const exists = prev.some(
                (c) => String(c.id || c.service_center_id) === String(centerId)
              );
              if (!exists) {
                return [...prev, enrichedCenter];
              }
              return prev.map(c => String(c.id || c.service_center_id) === String(centerId) ? { ...c, ...enrichedCenter } : c);
            });
          }
        })
        .catch(() => {
          const defaultMenu = [
            { name: 'Periodic General Service & Oil Change', price: 3500, duration: '45 mins', description: 'Engine oil replacement, oil filter renewal, 25-point multipoint safety health check.' },
            { name: 'Brake Inspection & Pad Replacement', price: 4000, duration: '60 mins', description: 'Front & rear brake disc inspection, caliper servicing, pad change, and hydraulic brake fluid check.' },
            { name: 'Comprehensive Computer Diagnostics', price: 1500, duration: '30 mins', description: 'Full OBD-II ECU diagnostic scanner check, fault code clearance, sensor livestreams.' },
            { name: 'Complete AC Service & Gas Recharge', price: 3200, duration: '45 mins', description: 'Cooling coil cleaning, compressor check, condenser flush, and R134a refrigerant top-up.' },
            { name: 'Wheel Alignment & Computer Balancing', price: 2000, duration: '40 mins', description: 'Laser 4-wheel alignment, camber/caster correction, and high-speed dynamic wheel balancing.' },
            { name: 'Suspension & Steering Overhaul', price: 5500, duration: '90 mins', description: 'Bushings, tie rod ends, ball joints, and shock absorber inspection with road test.' },
            { name: 'Complete Vehicle Health Check & Tuning', price: 4500, duration: '75 mins', description: 'Spark plugs, throttle body cleaning, air filter, fuel system check, and electrical testing.' }
          ];
          const fallbackCenter = {
            id: centerId,
            service_center_id: centerId,
            name: 'AutoTrack Certified Service Center',
            city: 'Islamabad',
            address: 'Authorized Service Branch',
            phone: '051-2890012',
            services_menu: defaultMenu
          };
          setSelectedCenterDetails(fallbackCenter);
          setNearbyServiceCenters(prev => {
            const exists = prev.some(c => String(c.id || c.service_center_id) === String(centerId));
            return exists ? prev : [fallbackCenter, ...prev];
          });
        });
    } else {
      setSelectedCenterDetails(null);
    }
  }, [preselectedCenterId, form.assigned_service_center]);

  useEffect(() => {
    if (preselectedServiceName) {
      const matchCommon = COMMON_SERVICES.find(
        (s) => s.label.toLowerCase() === preselectedServiceName.toLowerCase() || s.value.toLowerCase() === preselectedServiceName.toLowerCase()
      );
      setForm((prev) => ({
        ...prev,
        service_type: matchCommon ? matchCommon.value : 'custom',
        custom_service_type: matchCommon ? '' : preselectedServiceName,
        description: preselectedDesc || prev.description,
      }));
      setSelectedMenuItem({
        name: preselectedServiceName,
        price: preselectedPrice,
        description: preselectedDesc || '',
      });
    }
  }, [preselectedServiceName, preselectedPrice, preselectedDesc]);

  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        if (isEdit) {
          const schedule = await maintenanceAPI.getById(id);
          const isCustom = !COMMON_SERVICES.some(s => s.value === schedule.service_type);
          setForm({
            vehicle_id: schedule.vehicle_id || '',
            service_type: isCustom ? 'custom' : (schedule.service_type || 'oil_change'),
            custom_service_type: isCustom ? (schedule.service_name || schedule.service_type || '') : '',
            daily_usage_km: schedule.daily_usage_km || '35',
            interval_miles: schedule.interval_miles || '5000',
            description: schedule.description || '',
            assigned_service_center: schedule.assigned_to || '',
            scheduled_date: schedule.next_service_date ? new Date(schedule.next_service_date).toISOString().split('T')[0] : (schedule.scheduled_date ? new Date(schedule.scheduled_date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0]),
            scheduled_time: schedule.scheduled_time || '10:00',
          });
          const vehiclesData = await vehiclesAPI.getAll();
          const vList = Array.isArray(vehiclesData) ? vehiclesData : vehiclesData.vehicles || [];
          setVehicles(vList);
        } else if (!isServiceUser) {
          const vehiclesData = await vehiclesAPI.getAll();
          const vList = Array.isArray(vehiclesData) ? vehiclesData : vehiclesData.vehicles || [];
          setVehicles(vList);
          if (vList.length > 0) {
            setForm(prev => ({ ...prev, vehicle_id: prev.vehicle_id || vList[0].id }));
          }
        } else if (searchParams.get('username')) {
          const uParam = searchParams.get('username');
          const foundUser = await usersAPI.getByUsername(uParam);
          if (foundUser) {
            setSelectedCustomer(foundUser);
            const res = await vehiclesAPI.searchByOwner(foundUser.id);
            const list = Array.isArray(res?.vehicles) ? res.vehicles : (Array.isArray(res) ? res : []);
            setVehicles(list);
            if (list.length > 0) setForm(prev => ({ ...prev, vehicle_id: list[0].id }));
          }
        }

        if (navigator.geolocation) {
          navigator.geolocation.getCurrentPosition(
            (position) => {
              const coords = {
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              };
              setUserLocation(coords);
              loadNearbyCenters(coords.lat, coords.lng);
            },
            (err) => {
              console.warn('Geolocation denied or unavailable:', err);
              const fallback = { lat: 33.6844, lng: 73.0479 };
              setUserLocation(fallback);
              loadNearbyCenters(fallback.lat, fallback.lng);
            }
          );
        }
      } catch (err) {
        setError('Failed to load maintenance form data.');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [id, isEdit]);

  const loadNearbyCenters = async (lat, lng) => {
    setFetchingCenters(true);
    try {
      const data = await serviceCentersAPI.getNearby({ lat, lng, km: 35 });
      const centers = Array.isArray(data) ? data : data.centers || data.service_centers || [];
      const uniqueCenters = Array.from(new Map(centers.map(c => [String(c.id || c.service_center_id), c])).values());
      setNearbyServiceCenters(uniqueCenters);
    } catch (err) {
      console.warn('Failed to load nearby service centers', err);
    } finally {
      setFetchingCenters(false);
    }
  };

  const handleInputChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleServiceTypeSelect = (serviceValue) => {
    setForm((prev) => ({
      ...prev,
      service_type: serviceValue,
      custom_service_type: '',
    }));
  };

  const calculateIntervalDays = () => {
    const dailyKm = parseFloat(form.daily_usage_km) || 0;
    const intervalMiles = parseFloat(form.interval_miles) || 0;

    if (dailyKm > 0 && intervalMiles > 0) {
      return Math.max(7, Math.ceil(intervalMiles / dailyKm));
    }
    return 180;
    };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (isServiceUser && !isEdit && !selectedCustomer) {
      setError('Enforced customer selection: Please search and select a customer by @username before scheduling maintenance.');
      return;
    }

    if (!form.vehicle_id) {
      setError('Please select a vehicle to maintain.');
      return;
    }

    const selectedType = form.service_type === 'custom'
      ? form.custom_service_type
      : (COMMON_SERVICES.find(s => s.value === form.service_type)?.label || form.service_type);

    if (!selectedType || !selectedType.trim()) {
      setError('Please select or enter a valid service type.');
      return;
    }

    setLoading(true);

    try {
      const selectedCenterObj = nearbyServiceCenters.find(c => String(c.id || c.service_center_id) === String(form.assigned_service_center));
      let dist = selectedCenterObj?.distance_km || selectedCenterObj?.distance;
      if (dist == null && userLocation && selectedCenterObj?.latitude && selectedCenterObj?.longitude) {
        dist = calculateHaversineDistance(userLocation.lat, userLocation.lng, Number(selectedCenterObj.latitude), Number(selectedCenterObj.longitude));
      }
      dist = dist != null ? parseFloat(dist) : 0;
      const chargeCalc = calculateServiceCharges(dist);

      const payload = {
        vehicle_id: form.vehicle_id,
        service_name: selectedType,
        service_type: form.service_type === 'custom' ? 'custom' : form.service_type,
        description: form.description || null,
        daily_usage_km: parseFloat(form.daily_usage_km) || 0,
        interval_miles: parseFloat(form.interval_miles) || 0,
        interval_days: calculateIntervalDays(),
        assigned_to: form.assigned_service_center || null,
        next_service_date: form.scheduled_date || undefined,
        scheduled_date: form.scheduled_date || undefined,
        scheduled_time: form.scheduled_time || '10:00',
        distance_km: form.assigned_service_center ? dist : null,
        service_charge: form.assigned_service_center ? chargeCalc.service_charge : 0,
        estimated_cost: form.assigned_service_center ? chargeCalc.total_estimated_fee : null,
        customer_lat: userLocation?.lat || null,
        customer_lng: userLocation?.lng || null,
      };

      if (!isEdit && form.assigned_service_center) {
        setPendingPayload({
          payload,
          selectedCenterObj,
          dist,
          chargeCalc,
          selectedType
        });
        setShowPaymentModal(true);
        setLoading(false);
        return;
      }

      if (isEdit) {
        await maintenanceAPI.update(id, payload);
        setSuccess('Maintenance schedule updated successfully.');
      } else {
        await maintenanceAPI.create(payload);
        setSuccess('Maintenance schedule created successfully.');
      }

      setTimeout(() => {
        navigate('/dashboard/maintenance');
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save maintenance schedule.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handlePaymentCompleted = async (paymentResult) => {
    setShowPaymentModal(false);
    if (!pendingPayload) return;
    setLoading(true);

    try {
      const finalPayload = {
        ...pendingPayload.payload,
        payment_id: paymentResult?.transaction_id || `PAY-MT-${Date.now().toString().slice(-6)}`,
        payment_method: paymentResult?.payment_method || 'jazzcash',
        payment_status: 'completed',
        platform_fee: 50
      };

      await maintenanceAPI.create(finalPayload);
      setSuccess('Payment Authorized! Maintenance appointment booked successfully.');
      setTimeout(() => {
        navigate('/dashboard/maintenance');
      }, 1200);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to finalize paid booking.');
    } finally {
      setLoading(false);
    }
  };

  const intervalDays = calculateIntervalDays();

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200">
        <div>
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-slate-800 transition-colors mb-2 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Maintenance Hub</span>
          </button>
          <div className="flex items-center gap-2">
            <span className="p-2 rounded-xl bg-blue-50 text-blue-600 border border-blue-100">
              <Wrench className="w-5 h-5" />
            </span>
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 tracking-tight">
                {isEdit ? 'Edit Maintenance Schedule' : 'Schedule Vehicle Maintenance'}
              </h1>
              <p className="text-xs text-slate-500 mt-0.5">
                Automated predictive service reminders and distance-rated intake bookings
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-blue-50 text-blue-700 border border-blue-200 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            Predictive Mileage Engine
          </span>
        </div>
      </div>

      {selectedCenterDetails && (
        <div className="bg-gradient-to-r from-blue-900 to-indigo-900 text-white rounded-2xl p-5 shadow-sm space-y-3 animate-fadeIn">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white shrink-0 border border-white/20">
                <Building2 className="w-5 h-5 text-blue-200" />
              </div>
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-blue-300">
                  Selected Workshop for Maintenance
                </span>
                <h2 className="text-base font-extrabold text-white">
                  {selectedCenterDetails.name}
                </h2>
                <p className="text-xs text-blue-200 mt-0.5">
                  {selectedCenterDetails.address || selectedCenterDetails.city || 'Verified Workshop'} • Tel: {selectedCenterDetails.phone || '051-2345678'}
                </p>
              </div>
            </div>
            <div className="text-right shrink-0">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 rounded-full text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Verified Workshop
              </span>
            </div>
          </div>
          {selectedMenuItem && (
            <div className="p-3 bg-white/10 border border-white/15 rounded-xl flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Selected Package: <strong className="text-white font-extrabold">{selectedMenuItem.name}</strong>
                  {selectedMenuItem.description && <span className="text-blue-200 ml-1.5 hidden sm:inline">({selectedMenuItem.description})</span>}
                </span>
              </div>
              <span className="font-extrabold text-blue-200 font-mono text-sm shrink-0">
                PKR {Number(selectedMenuItem.price).toLocaleString()}
              </span>
            </div>
          )}
        </div>
      )}

      {error && (
        <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start gap-3 shadow-2xs">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div className="flex-1 font-semibold">{error}</div>
        </div>
      )}

      {success && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-xs text-emerald-800 flex items-start gap-3 shadow-2xs">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <div className="flex-1 font-semibold">{success}</div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">

        {isServiceUser && !isEdit && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900">1. Customer Verification (@username)</h3>
              </div>
              <span className="text-[11px] font-bold text-rose-500 uppercase tracking-wider">Required</span>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700">
                Customer Account Username
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={customerUsernameInput}
                    onChange={(e) => {
                      setCustomerUsernameInput(e.target.value);
                      if (customerSearchError) setCustomerSearchError('');
                    }}
                    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); handleSearchCustomer(); } }}
                    placeholder="Enter customer username"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleSearchCustomer}
                  disabled={searchingCustomer}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition-all shadow-xs shrink-0 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{searchingCustomer ? 'Verifying...' : 'Locate Customer'}</span>
                </button>
              </div>
              {customerSearchError && (
                <p className="text-xs text-rose-600 font-semibold">{customerSearchError}</p>
              )}

              {selectedCustomer && (
                <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                      {selectedCustomer.first_name ? selectedCustomer.first_name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">
                        {selectedCustomer.first_name} {selectedCustomer.last_name || selectedCustomer.name || ''}
                      </p>
                      <p className="text-[11px] text-emerald-700 font-mono">
                        @{selectedCustomer.username || 'client'} • {selectedCustomer.email}
                      </p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold bg-white text-emerald-800 border border-emerald-300 px-2 py-0.5 rounded-full">
                    Customer Verified
                  </span>
                </div>
              )}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Car className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900">
                {isServiceUser && !isEdit ? '2. Select Target Vehicle' : '1. Select Target Vehicle'}
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">Required</span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Which vehicle requires maintenance?
            </label>
            {isServiceUser && !isEdit && !selectedCustomer ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-600 flex items-center gap-2">
                <User className="w-4 h-4 text-blue-500 shrink-0" />
                <span>Please locate and verify a customer account above to view and select their registered vehicles.</span>
              </div>
            ) : vehicles.length === 0 ? (
              <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                {isServiceUser ? 'No registered vehicles found for this customer. Please register a vehicle first.' : 'No registered vehicles found in your garage. Please add a vehicle before scheduling.'}
              </div>
            ) : (
              <select
                value={form.vehicle_id}
                onChange={(e) => handleInputChange('vehicle_id', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                required
              >
                <option value="">-- Choose a Vehicle --</option>
                {vehicles.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.make} {v.model} ({v.year}) — {v.license_plate || v.registration_number || v.vin || 'Vehicle'}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Wrench className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900">2. Service Category & Workshop Menu</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">Select one package</span>
          </div>

          {selectedMenuItem && (
            <div className="p-3.5 bg-blue-50/90 border border-blue-200 rounded-xl flex items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center font-bold text-xs shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                    Selected Service from {selectedCenterDetails?.name || 'Workshop'}
                  </span>
                  <h4 className="text-xs font-black text-slate-900">{selectedMenuItem.name}</h4>
                  {selectedMenuItem.description && (
                    <p className="text-[11px] text-slate-500 mt-0.5">{selectedMenuItem.description}</p>
                  )}
                </div>
              </div>
              {selectedMenuItem.price && (
                <div className="text-right shrink-0">
                  <span className="text-xs font-extrabold text-blue-700 font-mono">
                    PKR {Number(selectedMenuItem.price).toLocaleString()}
                  </span>
                  <span className="block text-[10px] text-slate-400">Workshop Rate</span>
                </div>
              )}
            </div>
          )}

          {selectedCenterDetails && (
            (() => {
              const menu = Array.isArray(selectedCenterDetails.services_menu) && selectedCenterDetails.services_menu.length > 0
                ? selectedCenterDetails.services_menu
                : (Array.isArray(selectedCenterDetails.services)
                  ? selectedCenterDetails.services.map((s) => typeof s === 'object' ? s : { name: String(s), price: 2500, duration: '45 mins', description: `Certified ${s} service` })
                  : []);

              if (menu.length === 0) return null;

              return (
                <div className="p-4 bg-slate-50/80 rounded-2xl border border-slate-200 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Building2 className="w-4 h-4 text-blue-600" />
                      <span className="text-xs font-bold text-slate-900">
                        {selectedCenterDetails.name} — Service Menu & Fixed Prices
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-blue-700 bg-blue-100/80 px-2.5 py-0.5 rounded-full border border-blue-200 self-start sm:self-auto">
                      Click any service below to select with fixed price
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {menu.map((item, idx) => {
                      const itemName = typeof item === 'object' ? (item.name || item.service_name) : String(item);
                      const itemPrice = typeof item === 'object' && item.price ? Number(item.price) : 2500;
                      const itemDuration = typeof item === 'object' && item.duration ? item.duration : '45 mins';
                      const itemDesc = typeof item === 'object' ? item.description : '';
                      const isItemActive = (selectedMenuItem?.name === itemName) || (form.custom_service_type === itemName);

                      return (
                        <div
                          key={`menu-${idx}`}
                          onClick={() => {
                            const chosen = { name: itemName, price: itemPrice, duration: itemDuration, description: itemDesc };
                            setSelectedMenuItem(chosen);
                            setForm(prev => ({
                              ...prev,
                              service_type: 'custom',
                              custom_service_type: itemName,
                              description: itemDesc || prev.description
                            }));
                          }}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-start justify-between gap-3 ${isItemActive
                            ? 'border-blue-600 bg-blue-50/90 ring-2 ring-blue-500/20 text-blue-900 font-bold shadow-2xs'
                            : 'border-slate-200 bg-white hover:bg-slate-100/70 text-slate-800'
                            }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold truncate">{itemName}</span>
                              {itemDuration && (
                                <span className="text-[9px] px-1.5 py-0.5 bg-slate-100 text-slate-500 rounded font-mono">
                                  {itemDuration}
                                </span>
                              )}
                            </div>
                            {itemDesc && (
                              <p className="text-[11px] text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                {itemDesc}
                              </p>
                            )}
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-xs font-black text-blue-700 font-mono block">
                              PKR {itemPrice.toLocaleString()}
                            </span>
                            <span className={`text-[10px] font-semibold mt-1 inline-block px-2 py-0.5 rounded ${isItemActive ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600'
                              }`}>
                              {isItemActive ? '✓ Selected' : 'Choose'}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-2.5">
              Standard Service Packages {selectedCenterDetails && <span className="text-[11px] font-normal text-slate-400">(Or choose a generic package)</span>}
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
              {COMMON_SERVICES.map((service) => {
                const isSelected = form.service_type === service.value && !selectedMenuItem;
                const IconComp = service.icon;
                return (
                  <button
                    key={service.value}
                    type="button"
                    onClick={() => {
                      setSelectedMenuItem(null);
                      handleServiceTypeSelect(service.value);
                    }}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${isSelected
                      ? 'border-blue-600 bg-blue-50/70 text-blue-900 font-bold ring-2 ring-blue-500/20 shadow-2xs'
                      : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 text-slate-700'
                      }`}
                  >
                    <IconComp className="w-4 h-4 text-slate-500" />
                    <span className="text-xs font-semibold leading-tight">{service.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setSelectedMenuItem(null);
                  handleInputChange('service_type', 'custom');
                }}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-2.5 ${form.service_type === 'custom' && !selectedMenuItem
                  ? 'border-blue-600 bg-blue-50/70 text-blue-900 font-bold ring-2 ring-blue-500/20 shadow-2xs'
                  : 'border-slate-200 bg-slate-50/50 hover:bg-slate-100/70 text-slate-700'
                  }`}
              >
                <PenTool className="w-4 h-4 text-slate-500" />
                <span className="text-xs font-semibold leading-tight">Custom Job</span>
              </button>
            </div>
          </div>

          {form.service_type === 'custom' && (
            <div className="pt-2 animate-fadeIn">
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Specify Custom Maintenance Task
              </label>
              <input
                type="text"
                placeholder="e.g., Timing belt replacement, suspension overhaul, ECU remapping..."
                value={form.custom_service_type}
                onChange={(e) => handleInputChange('custom_service_type', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                required
              />
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900">3. Usage & Reminder Cycle</h3>
            </div>
            <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
              Predictive Tracking
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Daily Driving Average (KM)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="0.1"
                  step="any"
                  placeholder="e.g., 35"
                  value={form.daily_usage_km}
                  onChange={(e) => handleInputChange('daily_usage_km', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                  required
                />
                <span className="absolute right-3 top-2.5 text-[11px] font-bold text-slate-400">km/day</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Average daily distance driven</p>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Service Odometer Interval (KM)
              </label>
              <div className="relative">
                <input
                  type="number"
                  min="1"
                  step="any"
                  placeholder="e.g., 5000"
                  value={form.interval_miles}
                  onChange={(e) => handleInputChange('interval_miles', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                  required
                />
                <span className="absolute right-3 top-2.5 text-[11px] font-bold text-slate-400">km</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1">Target distance between major services</p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-blue-50 to-indigo-50/60 border border-blue-100 rounded-xl p-3.5 flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-blue-600 shrink-0" />
              <div>
                <span className="font-bold text-blue-950 block">Next Recommended Service Cycle</span>
                <span className="text-[11px] text-blue-700">Calculated automatically from your daily driving metrics</span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-sm font-extrabold text-blue-900">~{intervalDays} Days</span>
              <span className="block text-[10px] text-blue-600 font-medium">approx. {Math.round(intervalDays / 30)} months</span>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900">Preferred Appointment Schedule</h3>
            </div>
            <span className="text-[11px] font-bold text-blue-600">Date & Slot</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Service Appointment Date *
              </label>
              <input
                type="date"
                min={new Date().toISOString().split('T')[0]}
                value={form.scheduled_date}
                onChange={(e) => handleInputChange('scheduled_date', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5">
                Appointment Time Slot *
              </label>
              <input
                type="time"
                value={form.scheduled_time}
                onChange={(e) => handleInputChange('scheduled_time', e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-mono font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all"
                required
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="text-[11px] font-bold text-slate-400">Quick slots:</span>
            {['09:00', '10:30', '12:00', '14:30', '16:00', '17:30'].map((slot) => (
              <button
                key={slot}
                type="button"
                onClick={() => handleInputChange('scheduled_time', slot)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold transition-colors cursor-pointer ${form.scheduled_time === slot
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
              >
                {slot}
              </button>
            ))}
          </div>
        </div>

        {!isServiceUser && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <Building2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-sm font-extrabold text-slate-900">4. Select Service Center Workshop</h3>
              </div>
              <span className="text-[11px] font-bold text-slate-500">Optional Intake Booking</span>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                <span>Nearby Certified Workshops (Within 35 km)</span>
                {userLocation && (
                  <span className="text-[10px] text-slate-400 font-normal flex items-center gap-1">
                    <Navigation className="w-3 h-3 text-blue-500" />
                    GPS Grounded
                  </span>
                )}
              </label>

              {fetchingCenters ? (
                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 text-center flex items-center justify-center gap-2">
                  <span className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                  Locating verified workshops near your location...
                </div>
              ) : (
                <select
                  value={form.assigned_service_center}
                  onChange={(e) => handleInputChange('assigned_service_center', e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                >
                  <option value="">-- Don't assign a workshop yet (Reminder only) --</option>
                  {(() => {
                    const allOptions = [...nearbyServiceCenters];
                    if (selectedCenterDetails && !allOptions.some(c => String(c.id || c.service_center_id) === String(selectedCenterDetails.id || selectedCenterDetails.service_center_id))) {
                      allOptions.unshift(selectedCenterDetails);
                    }
                    return allOptions.map((center) => {
                      const cid = center.id || center.service_center_id;
                      let dist = center.distance_km || center.distance;
                      if (dist == null && userLocation && center.latitude && center.longitude) {
                        dist = calculateHaversineDistance(userLocation.lat, userLocation.lng, Number(center.latitude), Number(center.longitude));
                      }
                      const distText = dist != null ? ` — ${Number(dist).toFixed(1)} km away` : '';
                      return (
                        <option key={cid} value={cid}>
                          {center.name} ({center.city || 'Workshop'}){distText}
                        </option>
                      );
                    });
                  })()}
                </select>
              )}

              {form.assigned_service_center && (() => {
                const sel = nearbyServiceCenters.find(c => String(c.id || c.service_center_id) === String(form.assigned_service_center));
                let dist = sel?.distance_km || sel?.distance;
                if (dist == null && userLocation && sel?.latitude && sel?.longitude) {
                  dist = calculateHaversineDistance(userLocation.lat, userLocation.lng, Number(sel.latitude), Number(sel.longitude));
                }
                dist = dist != null ? parseFloat(dist) : 0;
                const chargeData = calculateServiceCharges(dist);
                const badge = getServiceChargeBadge(dist);

                return (
                  <div className="mt-3.5 p-4 rounded-xl bg-slate-50/90 border border-slate-200 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-extrabold text-slate-900">
                          Verified Workshop Distance & Intake Quote
                        </span>
                      </div>
                      <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${badge.bgClass}`}>
                        {badge.tag}
                      </span>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-white rounded-lg p-3 border border-slate-200/80 text-center text-xs">
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Distance</div>
                        <div className="font-extrabold text-slate-900 mt-0.5">{dist.toFixed(1)} KM</div>
                      </div>
                      <div className="border-x border-slate-100">
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Service Charge</div>
                        <div className={`font-extrabold mt-0.5 ${chargeData.service_charge === 0 ? 'text-emerald-600' : 'text-blue-600'}`}>
                          {chargeData.formatted_service_charge}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Est. Total Fee</div>
                        <div className="font-black text-slate-900 mt-0.5">{chargeData.formatted_total_fee}</div>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 leading-snug">
                      {chargeData.rate_description} • Includes initial diagnostic evaluation & distance intake logistics.
                    </p>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-600" />
              <h3 className="text-sm font-extrabold text-slate-900">5. Special Instructions & Notes</h3>
            </div>
            <span className="text-[11px] font-bold text-slate-400">Optional</span>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Specific symptoms, replacement parts, or technician instructions
            </label>
            <textarea
              rows={3}
              placeholder="e.g., Noticeable squeal from front disc brakes under high load, inspect suspension bushings..."
              value={form.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => navigate(-1)}
            disabled={loading}
            className="w-full sm:w-auto px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                Saving Schedule...
              </>
            ) : isEdit ? (
              'Update Maintenance Schedule'
            ) : form.assigned_service_center ? (
              'Proceed to Pre-Booking Authorization'
            ) : (
              'Create Maintenance Schedule'
            )}
          </button>
        </div>
      </form>

      {showPaymentModal && pendingPayload && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          bookingType="maintenance"
          serviceCenterId={form.assigned_service_center}
          serviceCenterName={pendingPayload.selectedCenterObj?.name || 'Verified Workshop'}
          serviceTitle={`Maintenance: ${pendingPayload.selectedType}`}
          baseFee={500}
          distanceCharge={pendingPayload.chargeCalc?.service_charge || 0}
          distanceKm={pendingPayload.dist || 0}
          emergencySurcharge={0}
          platformFee={50}
          onPaymentSuccess={handlePaymentCompleted}
        />
      )}
    </div>
  );
}
