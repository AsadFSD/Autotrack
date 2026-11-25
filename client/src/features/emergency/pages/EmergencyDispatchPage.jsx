import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { 
  AlertTriangle, 
  MapPin, 
  Car, 
  Zap, 
  Wrench, 
  Compass, 
  ShieldAlert, 
  Clock, 
  CheckCircle2, 
  Loader, 
  PhoneCall, 
  Radio, 
  ArrowRight,
  History,
  Info,
  Check,
  CreditCard
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { emergencyAPI } from '../emergencyAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { calculateHaversineDistance, calculateServiceCharges } from '../../../utils/serviceCharges';
import { 
  estimateUrbanDrivingKm, 
  fetchRoadDrivingDistance, 
  reverseGeocodeLocation, 
  getNearestPakistaniCity,
  getUserAccurateLocation,
  saveUserAccurateLocation,
  getSavedUserLocation
} from '../../../utils/distanceUtils';
import LiveMechanicTracker from '../components/LiveMechanicTracker';
import ServiceCenterEmergencyConsole from '../components/ServiceCenterEmergencyConsole';
import PaymentModal from '../../../components/payment/PaymentModal';
import GoogleLocationBar from '../../../components/common/GoogleLocationBar';
const MapView = React.lazy(() => import('../../servicecenters/components/MapView'));

export default function EmergencyDispatchPage() {
  const { user } = useAuth();
  const userRole = String(user?.role || '').toUpperCase();
  const isServiceOrAdmin = ['SERVICE_CENTER', 'ADMIN', 'SUPER_ADMIN'].includes(userRole);

  if (isServiceOrAdmin) {
    return <ServiceCenterEmergencyConsole />;
  }

  return <OwnerEmergencyDispatchFlow user={user} />;
}

function OwnerEmergencyDispatchFlow({ user }) {
  const [searchParams] = useSearchParams();
  const dispatchIdParam = searchParams.get('dispatch_id');

  const [activeDispatch, setActiveDispatch] = useState(null);
  const [loading, setLoading] = useState(true);
  const [catalog, setCatalog] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [serviceCenters, setServiceCenters] = useState([]);
  const [userCity, setUserCity] = useState(user?.city || '');
  const [showAllCities, setShowAllCities] = useState(false);
  const [userLocation, setUserLocation] = useState({
    lat: 33.6844,
    lng: 73.0479,
    address: user?.city ? `${user.city}, Breakdown Location` : 'Current Roadside Location',
    city: user?.city || ''
  });
  const [locating, setLocating] = useState(false);
  const [historyList, setHistoryList] = useState([]);
  const [activeTab, setActiveTab] = useState('sos');

  const [selectedVehicleId, setSelectedVehicleId] = useState('');
  const [selectedServiceKey, setSelectedServiceKey] = useState('dead_battery');
  const [selectedCenterId, setSelectedCenterId] = useState('');
  const [customAddress, setCustomAddress] = useState(user?.city ? `${user.city}, Roadside Location` : 'Pinned Breakdown Location');
  const [notes, setNotes] = useState('');
  const [paymentPlan, setPaymentPlan] = useState('visiting_only');
  
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const activePromise = dispatchIdParam
        ? emergencyAPI.getById(dispatchIdParam)
            .then(res => ({ active: true, dispatch: res.dispatch || res }))
            .catch(() => emergencyAPI.getActiveDispatch())
        : emergencyAPI.getActiveDispatch();

      const [activeRes, catalogRes, vehiclesRes, centersRes, historyRes] = await Promise.allSettled([
        activePromise,
        emergencyAPI.getCatalog(3.5),
        vehiclesAPI.getAll(),
        serviceCentersAPI.getAll(),
        emergencyAPI.getHistory(1, 10)
      ]);

      if (activeRes.status === 'fulfilled') {
        const d = activeRes.value?.dispatch || (activeRes.value?.active ? activeRes.value?.dispatch : null);
        if (d) {
          setActiveDispatch(d);
          setActiveTab('sos');
        } else {
          setActiveDispatch(null);
        }
      } else {
        setActiveDispatch(null);
      }

      if (catalogRes.status === 'fulfilled' && catalogRes.value?.catalog) {
        const catList = catalogRes.value.catalog;
        setCatalog(catList);
        if (catList.length > 0 && !catList.find(c => (c.key || c.type) === selectedServiceKey)) {
          setSelectedServiceKey(catList[0].key || catList[0].type);
        }
      }

      if (vehiclesRes.status === 'fulfilled') {
        const rawVehicles = vehiclesRes.value?.vehicles || (Array.isArray(vehiclesRes.value) ? vehiclesRes.value : []);
        const vList = Array.from(new Map(rawVehicles.map(v => [String(v.id || v.vehicle_id), v])).values());
        setVehicles(vList);
        if (vList.length > 0) setSelectedVehicleId(vList[0].id || vList[0].vehicle_id);
      }

      if (centersRes.status === 'fulfilled') {
        const rawCenters = centersRes.value?.service_centers || centersRes.value?.centers || (Array.isArray(centersRes.value) ? centersRes.value : []);
        const cList = Array.from(new Map(rawCenters.map(c => [String(c.id || c.service_center_id), c])).values())
          .filter(c => c.emergency_dispatch_enabled !== false);
        setServiceCenters(cList);
        if (cList.length > 0) {
          let best = cList[0];
          let minDist = 999999;
          const userCity = user?.city ? user.city.toLowerCase().trim() : '';

          for (const c of cList) {
            if (userCity && c.city && c.city.toLowerCase().trim() === userCity) {
              best = c;
              break;
            }
            if (c.latitude && c.longitude && userLocation.lat && userLocation.lng) {
              const d = calculateHaversineDistance(userLocation.lat, userLocation.lng, Number(c.latitude), Number(c.longitude));
              if (d !== null && d < minDist) {
                minDist = d;
                best = c;
              }
            }
          }
          setSelectedCenterId(best.id || best.service_center_id);
        }
      }

      if (historyRes.status === 'fulfilled' && historyRes.value?.history) {
        setHistoryList(historyRes.value.history);
      }
    } catch (err) {
      console.error('Failed to load emergency data:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedServiceKey, dispatchIdParam, user?.city, userLocation.lat, userLocation.lng]);

  const [roadDistanceKm, setRoadDistanceKm] = useState(null);
  const [showPinpointMap, setShowPinpointMap] = useState(false);

  const detectGps = useCallback(async (forceFresh = false) => {
    setLocating(true);
    try {
      const pos = await getUserAccurateLocation({ forceFresh, useSaved: !forceFresh, requireReverse: true });
      const lat = pos.lat;
      const lng = pos.lng;

      const detectedAddress = pos.address || `Breakdown Location (${lat.toFixed(4)}°N, ${lng.toFixed(4)}°E)`;
      const detectedCityName = pos.city || user?.city || '';

      setUserCity(detectedCityName);
      setCustomAddress(detectedAddress);
      const updated = {
        lat,
        lng,
        address: detectedAddress,
        city: detectedCityName,
        accuracy: pos.accuracy,
        source: pos.source,
        isApproximate: pos.isApproximate,
      };
      setUserLocation(updated);
      saveUserAccurateLocation(updated);
    } catch (err) {
      console.warn('GPS detection notice:', err);
    } finally {
      setLocating(false);
    }
  }, [user?.city]);

  const handleLocationSelect = useCallback(async (loc) => {
    if (!loc || !Number.isFinite(Number(loc.lat)) || !Number.isFinite(Number(loc.lng))) return;
    const lat = Number(loc.lat);
    const lng = Number(loc.lng);

    let addr = loc.address;
    let cty = loc.city;

    if (!addr || !cty) {
      try {
        const geo = await reverseGeocodeLocation(lat, lng);
        if (geo) {
          addr = geo.address || addr;
          cty = geo.city || geo.nearestCity || cty;
        }
      } catch {}
    }

    if (!cty) cty = getNearestPakistaniCity(lat, lng);
    if (!addr) addr = `${cty}, Pakistan`;

    setUserCity(cty);
    setCustomAddress(addr);
    const updated = {
      lat,
      lng,
      address: addr,
      city: cty,
      accuracy: 15,
      source: 'manual',
      isManual: true,
    };
    setUserLocation(updated);
    saveUserAccurateLocation(updated);
  }, []);

  useEffect(() => {
    loadData();
    detectGps();
  }, [loadData, detectGps]);

  const activeCityClean = (userCity || userLocation?.city || user?.city || '').toLowerCase().trim();

  const displayedCenters = useMemo(() => {
    if (!serviceCenters || serviceCenters.length === 0) return [];
    if (showAllCities || !activeCityClean) return serviceCenters;

    const matched = serviceCenters.filter(c => c.city && c.city.toLowerCase().trim() === activeCityClean);
    if (matched.length > 0) return matched;
    return serviceCenters;
  }, [serviceCenters, showAllCities, activeCityClean]);

  useEffect(() => {
    if (displayedCenters.length > 0) {
      const exists = displayedCenters.some(c => String(c.id || c.service_center_id) === String(selectedCenterId));
      if (!exists) {
        let best = displayedCenters[0];
        let minDist = 999999;
        for (const c of displayedCenters) {
          if (c.latitude && c.longitude && userLocation.lat && userLocation.lng) {
            const d = estimateUrbanDrivingKm(userLocation.lat, userLocation.lng, Number(c.latitude), Number(c.longitude));
            if (d !== null && d < minDist) {
              minDist = d;
              best = c;
            }
          }
        }
        setSelectedCenterId(best.id || best.service_center_id);
      }
    }
  }, [displayedCenters, selectedCenterId, userLocation.lat, userLocation.lng]);

  const currentService = catalog.find(c => (c.key || c.type) === selectedServiceKey) || {
    key: 'dead_battery',
    type: 'dead_battery',
    title: 'Battery Jumpstart & Health Test',
    base_fee: 700,
    emergency_surcharge: 350,
    icon: 'Zap'
  };

  const selectedCenter = displayedCenters.find(c => String(c.id || c.service_center_id) === String(selectedCenterId)) || displayedCenters[0] || serviceCenters[0];

  useEffect(() => {
    if (userLocation?.lat && userLocation?.lng && selectedCenter?.latitude && selectedCenter?.longitude) {
      const controller = new AbortController();
      fetchRoadDrivingDistance(
        userLocation.lat,
        userLocation.lng,
        Number(selectedCenter.latitude),
        Number(selectedCenter.longitude),
        controller.signal
      ).then((res) => {
        if (res?.distanceKm) {
          setRoadDistanceKm(res.distanceKm);
        }
      }).catch(() => null);

      return () => controller.abort();
    }
  }, [userLocation?.lat, userLocation?.lng, selectedCenter?.latitude, selectedCenter?.longitude]);

  useEffect(() => {
    if (selectedCenterId) {
      emergencyAPI.getCatalog(3.5, selectedCenterId).then(res => {
        if (res?.catalog && res.catalog.length > 0) {
          setCatalog(res.catalog);
          if (!res.catalog.find(c => (c.key || c.type) === selectedServiceKey)) {
            setSelectedServiceKey(res.catalog[0].key || res.catalog[0].type);
          }
        }
      }).catch(() => {});
    }
  }, [selectedCenterId]);

  const distanceKm = roadDistanceKm != null
    ? roadDistanceKm
    : selectedCenter && selectedCenter.latitude && selectedCenter.longitude
    ? estimateUrbanDrivingKm(userLocation.lat, userLocation.lng, Number(selectedCenter.latitude), Number(selectedCenter.longitude))
    : 3.5;

  const distanceBreakdown = calculateServiceCharges(distanceKm);
  const distanceCharge = Math.max(100, Number(distanceBreakdown.service_charge || 100));
  const baseFee = Number(currentService.base_fee || 700);
  const emergencySurcharge = Number(currentService.emergency_surcharge || 350);
  const platformFee = 50;
  const totalAmount = baseFee + emergencySurcharge + distanceCharge + platformFee;

  const isVisitingOnly = paymentPlan === 'visiting_only';
  const payBaseFee = isVisitingOnly ? 0 : baseFee;
  const payEmergFee = isVisitingOnly ? 0 : emergencySurcharge;
  const payDistCharge = isVisitingOnly ? 100 : distanceCharge;
  const payPlatFee = isVisitingOnly ? 0 : platformFee;
  const payTotal = isVisitingOnly ? 100 : totalAmount;

  const [errorMessage, setErrorMessage] = useState('');

  const handleStartBooking = (e) => {
    e?.preventDefault?.();
    setErrorMessage('');
    setShowPaymentModal(true);
  };

  const handlePaymentSuccess = async (paymentResult) => {
    setShowPaymentModal(false);
    setSubmitting(true);
    setErrorMessage('');
    try {
      const selectedVehicle = vehicles.find(v => String(v.id || v.vehicle_id) === String(selectedVehicleId));
      
      const targetCenterId = selectedCenterId || selectedCenter?.id || null;
      const targetVehicleId = selectedVehicleId || null;

      const payload = {
        service_center_id: targetCenterId,
        vehicle_id: targetVehicleId,
        vehicle_make: selectedVehicle?.make || 'Toyota',
        vehicle_model: selectedVehicle?.model || 'Corolla',
        vehicle_year: selectedVehicle?.year || 2021,
        vehicle_registration: selectedVehicle?.license_plate || selectedVehicle?.registration_number || selectedVehicle?.vin || 'PK-8910',
        emergency_type: currentService.key || currentService.type,
        emergency_title: currentService.title,
        customer_address: customAddress,
        customer_lat: userLocation.lat,
        customer_lng: userLocation.lng,
        notes: notes || 'Roadside breakdown assistance needed',
        payment_id: paymentResult?.id || paymentResult?.transaction_id || null,
        payment_method: paymentResult?.payment_method || 'jazzcash',
        base_fee: payBaseFee,
        distance_charge: payDistCharge,
        emergency_surcharge: payEmergFee,
        platform_fee: payPlatFee,
        total_fee: payTotal,
        payment_selection: paymentPlan,
        distance_km: distanceKm
      };

      const res = await emergencyAPI.requestRescue(payload);
      if (res?.dispatch && selectedCenter) {
        res.dispatch.service_center_name = res.dispatch.service_center_name || selectedCenter.name || selectedCenter.center_name;
        res.dispatch.service_center_address = res.dispatch.service_center_address || selectedCenter.address;
        res.dispatch.service_center_phone = res.dispatch.service_center_phone || selectedCenter.phone;
        res.dispatch.service_center_city = res.dispatch.service_center_city || selectedCenter.city;
      }
      setActiveDispatch(res.dispatch);
    } catch (err) {
      console.error('Failed to create emergency request:', err);
      const msg = err.response?.data?.error || err.response?.data?.message || 'Failed to initialize emergency dispatch. Please try again.';
      setErrorMessage(msg);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <Loader className="w-8 h-8 animate-spin text-blue-600" />
        <span className="text-sm font-semibold">Connecting to Emergency Response Network...</span>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <nav className="flex flex-wrap items-center justify-between gap-3 text-xs font-semibold text-slate-500">
        <div className="flex items-center gap-2">
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-800 transition-colors font-medium flex items-center gap-1 hover:underline">
            Dashboard
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-900 font-bold">Emergency Assistance</span>
          {selectedCenter?.name && (
            <>
              <span className="text-slate-300">/</span>
              <span className="text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md font-bold text-[11px] truncate max-w-[200px] sm:max-w-none">
                {selectedCenter.name}
              </span>
            </>
          )}
        </div>
      </nav>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1 rounded-lg bg-rose-100 text-rose-600">
              <ShieldAlert className="w-4 h-4" />
            </span>
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Emergency Roadside Assistance
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Need help on the road? Request a mobile mechanic or tow service right to your location.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href={`tel:${user?.phone || '0800-28868'}`}
            className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold rounded-xl border border-rose-200 flex items-center gap-1.5 transition-colors"
          >
            <PhoneCall className="w-3.5 h-3.5" />
            <span>Helpline: {user?.phone || '0800-28868'}</span>
          </a>

          <button
            type="button"
            onClick={() => setActiveTab(activeTab === 'sos' ? 'history' : 'sos')}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            <span>{activeTab === 'sos' ? 'Past Requests' : 'Request Help'}</span>
          </button>
        </div>
      </div>

      {activeDispatch && activeTab === 'sos' ? (
        <LiveMechanicTracker
          dispatchData={activeDispatch}
          onRefresh={loadData}
          onCancelSuccess={() => setActiveDispatch(null)}
        />
      ) : activeTab === 'history' ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-extrabold text-slate-900">Past Emergency Requests</h3>
            <span className="text-xs text-slate-400">{historyList.length} past requests</span>
          </div>

          {historyList.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-400 space-y-2">
              <CheckCircle2 className="w-8 h-8 text-slate-300 mx-auto" />
              <p>No emergency requests yet.</p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {historyList.map((item, idx) => (
                <div key={`history-${item.id || idx}-${idx}`} className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900">{item.title || item.emergency_title || 'Roadside Assistance'}</span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-slate-100 text-slate-700">
                        {item.status || item.dispatch_status || 'dispatched'}
                      </span>
                    </div>
                    <p className="text-slate-500 text-[11px] mt-0.5">
                      {item.customer_address} • Assigned to {item.mechanic_name || 'Mechanic Unit'} ({item.service_center_name || 'Emergency Network'})
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-extrabold text-slate-900 text-sm">PKR {Number(item.total_fee || item.total_amount || 0).toLocaleString()}</span>
                    <span className="block text-[10px] text-slate-400">{new Date(item.created_at).toLocaleDateString()}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          <div className="lg:col-span-2 space-y-6">
            
            {errorMessage && (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-2xl text-xs text-rose-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="flex-1">
                  <span className="font-bold">Dispatch Error: </span>
                  {errorMessage}
                </div>
              </div>
            )}

            <form onSubmit={handleStartBooking} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              
              <div className="space-y-4">
                <div className="border-b border-slate-100 pb-3">
                  <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                    <Car className="w-4 h-4 text-blue-600" />
                    1. Select Vehicle & Workshop
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose which vehicle needs help and which nearby workshop will assist you
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <label className="block text-xs font-bold text-slate-900 mb-1.5 flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-blue-600" />
                      Select Vehicle
                    </label>
                    <select
                      value={selectedVehicleId}
                      onChange={(e) => setSelectedVehicleId(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:border-blue-500"
                      required
                    >
                      {vehicles.length === 0 ? (
                        <option value="">Select vehicle</option>
                      ) : (
                        vehicles.map((v, idx) => (
                          <option key={`veh-${v.id || v.vehicle_id || idx}-${idx}`} value={v.id || v.vehicle_id}>
                            {v.make} {v.model} ({v.year}) — {v.license_plate || v.registration_number || v.vin || 'Vehicle'}
                          </option>
                        ))
                      )}
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                        <Wrench className="w-3.5 h-3.5 text-blue-600" />
                        Select Workshop
                      </label>
                      {activeCityClean && serviceCenters.length > displayedCenters.length && (
                        <button
                          type="button"
                          onClick={() => setShowAllCities(prev => !prev)}
                          className="text-[10px] font-bold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer"
                        >
                          {showAllCities ? `Show ${userCity || 'Current City'} Only` : 'View All Cities'}
                        </button>
                      )}
                    </div>
                    {displayedCenters.length === 0 ? (
                      <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 font-medium">
                        No workshop currently available with emergency service. Call Helpline: 0800-28868.
                      </div>
                    ) : (
                      <>
                        <select
                          value={selectedCenterId}
                          onChange={(e) => setSelectedCenterId(e.target.value)}
                          className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-xs text-slate-800 font-semibold focus:outline-none focus:border-blue-500"
                          required
                        >
                          {displayedCenters.map((c, idx) => (
                            <option key={`center-${c.id || c.service_center_id || idx}-${idx}`} value={c.id || c.service_center_id}>
                              {c.name || c.center_name} ({c.city || 'Nearest Workshop'})
                            </option>
                          ))}
                        </select>
                        {selectedCenter && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-semibold text-slate-500">
                            <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                              Verified Workshop
                            </span>
                            <span>•</span>
                            <span>{selectedCenter.city || 'Local'}</span>
                            <span>•</span>
                            <span>{Number(distanceKm).toFixed(1)} km away</span>
                            {selectedCenter.rating && (
                              <>
                                <span>•</span>
                                <span className="text-amber-600 font-bold">★ {Number(selectedCenter.rating).toFixed(1)}</span>
                              </>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between pb-1">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-rose-600" />
                      2. Breakdown Location
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Enter the location where the vehicle is stopped so the mechanic can reach you
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPinpointMap((prev) => !prev)}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <span>{showPinpointMap ? 'Hide Map' : '🗺️ Adjust Pin on Map'}</span>
                  </button>
                </div>

                <GoogleLocationBar
                  currentLocation={userLocation}
                  onLocationSelect={handleLocationSelect}
                  onLocateMe={() => detectGps(true)}
                  locating={locating}
                  placeholder="Search street, road, or landmark (e.g. Islamabad Expressway, Blue Area)..."
                  showMapHint={!showPinpointMap}
                />

                {showPinpointMap && (
                  <div className="rounded-2xl overflow-hidden border border-slate-200 shadow-sm mt-2">
                    <div className="bg-slate-50 px-3 py-1.5 text-[11px] font-semibold text-slate-600 flex items-center justify-between border-b border-slate-200">
                      <span>Click anywhere or drag the blue pin to pinpoint vehicle</span>
                      <span className="text-blue-600 font-bold">Live Pinpoint</span>
                    </div>
                    <React.Suspense fallback={<div className="h-[240px] flex items-center justify-center text-xs text-slate-400">Loading Map...</div>}>
                      <MapView
                        userLat={userLocation?.lat}
                        userLng={userLocation?.lng}
                        userAccuracy={userLocation?.accuracy}
                        userAddress={customAddress}
                        onUserLocationChange={handleLocationSelect}
                        draggableUser={true}
                        selectedCenter={selectedCenter}
                        height="260px"
                        zoom={14}
                        onLocateMe={() => detectGps(true)}
                      />
                    </React.Suspense>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Street Address / Landmark Details:
                  </label>
                  <input
                    type="text"
                    value={customAddress}
                    onChange={(e) => setCustomAddress(e.target.value)}
                    placeholder="e.g. Islamabad Expressway near Faizabad, Blue Corolla"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between pb-1">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-600 animate-ping" />
                      3. What is the Emergency? (Select One)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose what assistance your vehicle requires right now
                    </p>
                  </div>
                  <span className="text-[11px] text-rose-600 font-bold bg-rose-50 px-2.5 py-1 rounded-md border border-rose-200">
                    Fast Response
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {catalog.map((cat, idx) => {
                    const itemKey = cat.key || cat.type;
                    const isSelected = selectedServiceKey === itemKey;
                    const combinedFee = Number(cat.base_fee || 0) + Number(cat.emergency_surcharge || 0);

                    return (
                      <button
                        key={`cat-${itemKey}-${idx}`}
                        type="button"
                        onClick={() => setSelectedServiceKey(itemKey)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                          isSelected
                            ? 'border-rose-600 bg-rose-50/60 ring-2 ring-rose-600/30 text-rose-950 font-bold shadow-xs'
                            : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                            isSelected ? 'border-rose-600 bg-rose-600' : 'border-slate-300 bg-white'
                          }`}>
                            {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold leading-tight text-slate-900">{cat.title}</span>
                          </div>
                          <div className="text-[11px] text-slate-500 mt-1 leading-snug">{cat.description}</div>
                          <div className="mt-2 text-[11px] font-extrabold text-rose-700">
                            Service Rate: PKR {combinedFee.toLocaleString()}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-2 border-t border-slate-100">
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  Any details for the mechanic (optional)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Car battery clicked and died, stopped on road shoulder..."
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between pb-1">
                  <div>
                    <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                      <CreditCard className="w-4 h-4 text-emerald-600" />
                      5. Payment & Service Charge Choice
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Choose to pay just the visiting charge upfront or the complete rescue package
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentPlan('visiting_only')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                      paymentPlan === 'visiting_only'
                        ? 'border-emerald-600 bg-emerald-50/70 ring-2 ring-emerald-600/30 text-emerald-950 font-bold shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                        paymentPlan === 'visiting_only' ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 bg-white'
                      }`}>
                        {paymentPlan === 'visiting_only' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-extrabold leading-tight text-slate-900 block">
                        Pay Visiting Charge Only (PKR 100)
                      </span>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                        Flat PKR 100 service charge regardless of distance. If the mechanic checks the car and does nothing, this is all you pay. If repairs are done, pay the repair invoice later on your dashboard.
                      </p>
                      <div className="mt-2 text-xs font-black text-emerald-700">
                        Total Due Now: PKR 100
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentPlan('full')}
                    className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-start gap-3 relative ${
                      paymentPlan === 'full'
                        ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-600/30 text-blue-950 font-bold shadow-xs'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      <div className={`w-4 h-4 rounded-full border flex items-center justify-center transition-colors ${
                        paymentPlan === 'full' ? 'border-blue-600 bg-blue-600' : 'border-slate-300 bg-white'
                      }`}>
                        {paymentPlan === 'full' && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <span className="text-xs font-extrabold leading-tight text-slate-900 block">
                        Pay Full Package Upfront
                      </span>
                      <p className="text-[11px] text-slate-500 mt-1 leading-snug">
                        Includes on-site diagnostic labor, emergency fee, and PKR 100 service charge in one full payment.
                      </p>
                      <div className="mt-2 text-xs font-black text-blue-700">
                        Total Due Now: PKR {totalAmount.toLocaleString()}
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-rose-600 to-rose-700 hover:from-rose-700 hover:to-rose-800 text-white font-extrabold text-xs sm:text-sm rounded-xl shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                {submitting ? (
                  <>
                    <Loader className="w-4 h-4 animate-spin" />
                    <span>Sending request to workshop...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {isVisitingOnly 
                        ? 'Pay Visiting Service Charge & Request Help (PKR 100)' 
                        : `Pay Full Package & Request Help (PKR ${totalAmount.toLocaleString()})`}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

            </form>

          </div>

          <div className="space-y-6">
            
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-700">
                  Bill Details
                </span>
                <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md ${
                  isVisitingOnly ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                }`}>
                  {isVisitingOnly ? 'Visiting Charge Only' : 'Complete Rescue Package'}
                </span>
              </div>

              <div className="space-y-2 text-xs">
                {isVisitingOnly ? (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Visiting & Diagnostic Service Fee:</span>
                      <span className="font-bold text-emerald-700">PKR 100</span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Flat PKR 100 regardless of distance. Covers initial inspection.
                    </div>
                    <div className="flex justify-between items-center pt-3 border-t border-slate-200 text-sm font-extrabold text-slate-900">
                      <span>Total Amount to Pay</span>
                      <span className="text-emerald-700 text-base">PKR 100</span>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex justify-between text-slate-600">
                      <span>Inspection & Service:</span>
                      <span className="font-semibold text-slate-800">PKR {baseFee.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <span className="flex items-center gap-1 text-rose-700 font-bold">
                        <span>Emergency Fee:</span>
                      </span>
                      <span className="font-bold text-rose-700">+PKR {emergencySurcharge.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <div>
                        <span className="block font-medium">Visiting Service Charge:</span>
                        <span className="text-[10px] text-slate-400">{Number(distanceKm || 0).toFixed(1)} km from workshop</span>
                      </div>
                      <span className="font-bold text-amber-700">
                        +PKR {distanceCharge.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex justify-between text-slate-600">
                      <span className="text-slate-500">Service Fee:</span>
                      <span className="font-semibold text-slate-700">PKR {platformFee.toLocaleString()}</span>
                    </div>

                    <div className="flex justify-between items-center pt-3 border-t border-slate-200 text-sm font-extrabold text-slate-900">
                      <span>Total Amount</span>
                      <span className="text-rose-600 text-base">PKR {totalAmount.toLocaleString()}</span>
                    </div>
                  </>
                )}
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-100 text-[11px] text-slate-600 space-y-1">
                <div className="font-bold text-slate-800 flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-blue-600" />
                  <span>Transparent Pricing Guarantee</span>
                </div>
                <p>
                  {isVisitingOnly 
                    ? 'Only pay the PKR 100 service charge now. Any additional repair costs will be billed by the mechanic after fixing the vehicle.' 
                    : 'Pay securely using JazzCash, EasyPaisa, or Debit/Credit Card before the mechanic is dispatched.'}
                </p>
              </div>
            </div>

            <div className="bg-amber-50/70 border border-amber-200/80 rounded-2xl p-4 text-xs text-amber-900 space-y-2">
              <span className="font-bold block flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                Roadside Safety Tips
              </span>
              <ul className="list-disc pl-4 space-y-1 text-[11px] text-amber-800">
                <li>Turn on your vehicle hazard warning lights immediately.</li>
                <li>Stay behind the road barrier or in a safe area.</li>
                <li>Keep your phone line free for the incoming call from the mechanic.</li>
              </ul>
            </div>

          </div>

        </div>
      )}

      {showPaymentModal && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          bookingType="emergency"
          serviceCenterId={selectedCenterId || selectedCenter?.id}
          serviceCenterName={selectedCenter?.name || selectedCenter?.center_name || 'AutoTrack Response Unit'}
          serviceTitle={isVisitingOnly ? `Visiting & Diagnostic Fee: ${currentService.title}` : `SOS: ${currentService.title}`}
          baseFee={payBaseFee}
          distanceCharge={payDistCharge}
          distanceKm={distanceKm}
          emergencySurcharge={payEmergFee}
          platformFee={payPlatFee}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}

    </div>
  );
}
