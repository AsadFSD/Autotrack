import React, { useEffect, useState, useRef, useCallback } from 'react';
import { serviceCentersAPI } from '../serviceCentersAPI';
import { useAuth } from '../../../hooks/useAuth';
import Loader from '../../../components/common/Loader';
import Modal from '../../../components/common/Modal';
import { useSocket } from '../../../hooks/useSocket';
import { useLocation, useNavigate } from 'react-router-dom';
import { 
  Search, 
  MapPin, 
  Navigation, 
  RotateCcw, 
  Map, 
  LayoutGrid, 
  Columns2,
  AlertCircle,
  Sparkles,
  Tag,
  ShieldAlert,
  Calendar,
  Clock,
  CheckCircle2,
  ArrowRight
} from 'lucide-react';

const MapView = React.lazy(() => import('../components/MapView'));
const ServiceCenterCard = React.lazy(() => import('../components/ServiceCenterCard'));
import GoogleLocationBar from '../../../components/common/GoogleLocationBar';
import { 
  estimateUrbanDrivingKm, 
  fetchRoadDrivingDistance, 
  reverseGeocodeLocation, 
  getNearestPakistaniCity,
  normalizePakistaniCity,
  isLocationInCityOrMetro,
  getUserAccurateLocation,
  saveUserAccurateLocation,
  getSavedUserLocation
} from '../../../utils/distanceUtils';

const DEFAULT_CITIES = [
  'Islamabad',
  'Rawalpindi',
  'Lahore',
  'Karachi',
  'Faisalabad',
  'Multan',
  'Peshawar',
  'Quetta',
  'Gujranwala',
  'Sialkot',
  'Hyderabad',
  'Abbottabad',
  'Bahawalpur',
  'Sargodha',
  'Sukkur',
];

const CITY_COORDINATES = [
  { city: 'Islamabad', lat: 33.7205, lng: 73.0579 },
  { city: 'Rawalpindi', lat: 33.5954, lng: 73.0538 },
  { city: 'Lahore', lat: 31.5204, lng: 74.3587 },
  { city: 'Karachi', lat: 24.8607, lng: 67.0011 },
  { city: 'Faisalabad', lat: 31.4285, lng: 73.1165 },
  { city: 'Multan', lat: 30.1990, lng: 71.4680 },
  { city: 'Peshawar', lat: 34.0084, lng: 71.5342 },
  { city: 'Quetta', lat: 30.1845, lng: 66.9984 },
  { city: 'Gujranwala', lat: 32.1617, lng: 74.1883 },
  { city: 'Sialkot', lat: 32.4945, lng: 74.5229 },
  { city: 'Hyderabad', lat: 25.3960, lng: 68.3578 },
  { city: 'Abbottabad', lat: 34.1688, lng: 73.2215 },
  { city: 'Bahawalpur', lat: 29.3544, lng: 71.6911 },
  { city: 'Sargodha', lat: 32.0836, lng: 72.6711 },
  { city: 'Sukkur', lat: 27.7052, lng: 68.8574 },
];

export function haversineKm(lat1, lon1, lat2, lon2) {
  if (lat1 == null || lon1 == null || lat2 == null || lon2 == null) return null;
  const p1 = Number(lat1);
  const l1 = Number(lon1);
  const p2 = Number(lat2);
  const l2 = Number(lon2);
  if (!Number.isFinite(p1) || !Number.isFinite(l1) || !Number.isFinite(p2) || !Number.isFinite(l2)) return null;
  
  const R = 6371; 
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(p2 - p1);
  const dLon = toRad(l2 - l1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(p1)) * Math.cos(toRad(p2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const dist = R * c;
  return Math.round(dist * 10) / 10;
}

function getNearestCity(lat, lng) {
  let closest = '';
  let minDist = Infinity;
  for (const c of CITY_COORDINATES) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d != null && d < minDist) {
      minDist = d;
      closest = c.city;
    }
  }
  return closest;
}

function normalizeText(value = '') {
  return String(value || '').trim().toLowerCase();
}

function isSameWorkshop(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.service_center_id && b.service_center_id && a.service_center_id === b.service_center_id) return true;
  if (a.branch_id && b.branch_id && a.branch_id === b.branch_id) return true;
  if (
    a.name &&
    b.name &&
    normalizeText(a.name) === normalizeText(b.name) &&
    normalizeText(a.city) === normalizeText(b.city)
  ) {
    return true;
  }
  return false;
}

export default function NearbyServices() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [selectedCity, setSelectedCity] = useState(user?.city || '');
  const [detectedCity, setDetectedCity] = useState(user?.city || '');
  const [cities, setCities] = useState(DEFAULT_CITIES);
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  
  const [userLoc, setUserLoc] = useState(null);
  const [radiusKm, setRadiusKm] = useState(20); 
  const [locationPermission, setLocationPermission] = useState('prompt');
  const [locationError, setLocationError] = useState('');
  const locationWatchId = useRef(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [serviceType, setServiceType] = useState('');
  const [specialty, setSpecialty] = useState('');
  

  const [selectedCenter, setSelectedCenter] = useState(null);
  const [viewMode, setViewMode] = useState('split'); 
  const [selectedCenterMenu, setSelectedCenterMenu] = useState(null);
  const [menuTab, setMenuTab] = useState('standard');
  const { socket } = useSocket();

  useEffect(() => {
    const handleMenuUpdated = (data) => {
      if (!data) return;
      const targetId = data.service_center_id || data.branch_id || data.id;
      const targetName = (data.name || '').trim().toLowerCase();
      const targetCity = (data.city || '').trim().toLowerCase();

      setCenters((prevCenters) =>
        prevCenters.map((c) => {
          const cId = c.id || c.service_center_id || c.branch_id;
          const cName = (c.name || '').trim().toLowerCase();
          const cCity = (c.city || '').trim().toLowerCase();

          const isMatch = (targetId && String(cId) === String(targetId)) ||
            (targetName && cName === targetName && targetCity === cCity);

          if (!isMatch) return c;

          const newServices = data.services || data.services_menu || c.services;
          const newEmergency = data.emergency_services || c.emergency_services;
          const minPrice = data.minPrice || c.minPrice;
          const maxPrice = data.maxPrice || c.maxPrice;

          return {
            ...c,
            services: newServices,
            services_menu: newServices,
            services_supported: Array.isArray(newServices)
              ? newServices.map(s => typeof s === 'object' ? s.name : s)
              : c.services_supported,
            emergency_services: newEmergency,
            emergency_dispatch_enabled: data.emergency_dispatch_enabled !== undefined ? data.emergency_dispatch_enabled : c.emergency_dispatch_enabled,
            minPrice,
            maxPrice,
          };
        })
      );

      setSelectedCenterMenu((prev) => {
        if (!prev) return prev;
        const prevId = prev.id || prev.service_center_id || prev.branch_id;
        const prevName = (prev.name || '').trim().toLowerCase();
        const prevCity = (prev.city || '').trim().toLowerCase();

        const isMatch = (targetId && String(prevId) === String(targetId)) ||
          (targetName && prevName === targetName && prevCity === targetCity);

        if (!isMatch) return prev;

        return {
          ...prev,
          services: data.services || data.services_menu || prev.services,
          services_menu: data.services || data.services_menu || prev.services_menu,
          emergency_services: data.emergency_services || prev.emergency_services,
          emergency_dispatch_enabled: data.emergency_dispatch_enabled !== undefined ? data.emergency_dispatch_enabled : prev.emergency_dispatch_enabled,
          minPrice: data.minPrice || prev.minPrice,
          maxPrice: data.maxPrice || prev.maxPrice,
        };
      });
    };

    if (socket) {
      socket.on('service-center:menu-updated', handleMenuUpdated);
      socket.on('service-center:updated', (payload) => {
        if (payload?.center) handleMenuUpdated(payload.center);
      });
    }

    const onCustomEvent = (e) => {
      if (e?.detail) handleMenuUpdated(e.detail);
    };
    window.addEventListener('service-center:menu-updated', onCustomEvent);

    let bc = null;
    try {
      bc = new BroadcastChannel('autotrack_service_centers');
      bc.onmessage = (ev) => {
        if (ev?.data?.type === 'service-center:menu-updated') {
          handleMenuUpdated(ev.data);
        }
      };
    } catch {}

    return () => {
      if (socket) {
        socket.off('service-center:menu-updated', handleMenuUpdated);
        socket.off('service-center:updated');
      }
      window.removeEventListener('service-center:menu-updated', onCustomEvent);
      if (bc) bc.close();
    };
  }, [socket]);

  useEffect(() => {
    serviceCentersAPI.getCities()
      .then((d) => {
        if (Array.isArray(d?.cities) && d.cities.length > 0) {
          setCities(d.cities);
        }
      })
      .catch(() => {});
  }, []);

  const detectCityName = useCallback(async (lat, lng) => {
    try {
      const geo = await reverseGeocodeLocation(lat, lng);
      if (geo?.city) {
        return normalizePakistaniCity(geo.city, lat, lng);
      }
    } catch {}

    return getNearestPakistaniCity(lat, lng) || getNearestCity(lat, lng);
  }, []);

  const requestUserLocation = useCallback(async (forceFresh = false) => {
    setLocating(true);
    setLocationError('');

    try {
      const loc = await getUserAccurateLocation({ forceFresh, useSaved: !forceFresh, requireReverse: true });
      const lat = loc.lat;
      const lng = loc.lng;
      const accuracy = loc.accuracy || 25;
      const address = loc.address || '';
      const rawCity = loc.city || '';
      const city = normalizePakistaniCity(rawCity, lat, lng) || getNearestPakistaniCity(lat, lng) || 'Islamabad';

      setUserLoc({
        lat,
        lng,
        accuracy,
        address,
        city,
        displayName: loc.displayName || address,
        source: loc.source,
        isApproximate: loc.isApproximate
      });
      setLocationPermission('granted');
      setLocationError('');

      if (city) {
        setDetectedCity(city);
        setSelectedCity(city);
        setCities((prev) => {
          if (!prev.includes(city)) {
            return [city, ...prev].sort();
          }
          return prev;
        });
      }
    } catch (error) {
      setLocationError(error.message || 'Unable to retrieve location.');
      if (user?.city) {
        setSelectedCity(normalizePakistaniCity(user.city));
      }
    } finally {
      setLocating(false);
    }
  }, [user?.city]);

  const handleUserLocationChange = useCallback(async (newCoords) => {
    if (!newCoords || !Number.isFinite(Number(newCoords.lat)) || !Number.isFinite(Number(newCoords.lng))) return;
    const lat = Number(newCoords.lat);
    const lng = Number(newCoords.lng);

    setUserLoc((prev) => ({
      ...(prev || {}),
      lat,
      lng,
      accuracy: 15,
      source: 'manual',
      isApproximate: false,
      address: newCoords.address || prev?.address || '',
      city: normalizePakistaniCity(newCoords.city || prev?.city || '', lat, lng),
    }));

    try {
      let resolvedAddress = newCoords.address;
      let resolvedCity = newCoords.city;

      if (!resolvedAddress || !resolvedCity) {
        const geo = await reverseGeocodeLocation(lat, lng);
        if (geo) {
          resolvedCity = normalizePakistaniCity(geo.city || geo.nearestCity, lat, lng);
          resolvedAddress = geo.address;
        }
      }

      if (!resolvedCity) {
        resolvedCity = getNearestPakistaniCity(lat, lng);
      } else {
        resolvedCity = normalizePakistaniCity(resolvedCity, lat, lng);
      }

      const payload = {
        lat,
        lng,
        accuracy: 15,
        address: resolvedAddress || `${resolvedCity}, Pakistan`,
        city: resolvedCity,
        displayName: resolvedAddress || `${resolvedCity}, Pakistan`,
        source: 'manual',
        isManual: true,
      };

      saveUserAccurateLocation(payload);
      setUserLoc(payload);

      if (resolvedCity) {
        setDetectedCity(resolvedCity);
        setSelectedCity(resolvedCity);
        setCities((prev) => {
          if (!prev.includes(resolvedCity)) {
            return [resolvedCity, ...prev].sort();
          }
          return prev;
        });
      }
    } catch (err) {
      console.warn('Reverse geocode error on location change:', err);
    }
  }, []);

  useEffect(() => {
    requestUserLocation();

    if (navigator.permissions) {
      navigator.permissions.query({ name: 'geolocation' })
        .then((permissionStatus) => {
          setLocationPermission(permissionStatus.state);
          permissionStatus.onchange = () => {
            setLocationPermission(permissionStatus.state);
            if (permissionStatus.state === 'granted') {
              requestUserLocation();
            }
          };
        })
        .catch(() => {});
    }

    return () => {
      if (locationWatchId.current != null && navigator.geolocation) {
        navigator.geolocation.clearWatch(locationWatchId.current);
      }
    };
  }, [requestUserLocation]);


  const loadCenters = useCallback(async () => {
    setLoading(true);
    try {
      let rawList = [];

      if (userLoc) {
        try {
          const res = await serviceCentersAPI.getNearby({
            lat: userLoc.lat,
            lng: userLoc.lng,
            radius: radiusKm === 'all' ? 150 : Math.max(Number(radiusKm) || 50, 50),
            service_type: serviceType || null,
            specialty: specialty || null,
          });
          if (Array.isArray(res?.centers)) {
            rawList = res.centers;
          } else if (Array.isArray(res)) {
            rawList = res;
          }
        } catch {
          rawList = [];
        }
      } else if (selectedCity) {
        try {
          const cleanCity = normalizePakistaniCity(selectedCity) || selectedCity;
          const res = await serviceCentersAPI.getByCity(cleanCity);
          if (Array.isArray(res?.centers)) {
            rawList = res.centers;
          } else if (Array.isArray(res)) {
            rawList = res;
          }
        } catch {
          rawList = [];
        }
      } else {
        try {
          const res = await serviceCentersAPI.getAll();
          if (Array.isArray(res?.centers)) {
            rawList = res.centers;
          } else if (Array.isArray(res)) {
            rawList = res;
          }
        } catch {
          rawList = [];
        }
      }

      const seenWorkshopKeys = new Set();
      const uniqueList = [];

      for (const item of rawList) {
        if (!item) continue;
        const nameClean = normalizeText(item.name || '');
        const cityClean = normalizeText(item.city || '');
        const addrClean = normalizeText(item.address || '');
        const scId = item.service_center_id || item.id;

        const nameCityKey = `${nameClean}::${cityClean}`;
        const nameAddrKey = addrClean ? `${nameClean}::${addrClean}` : nameCityKey;
        const scIdKey = scId ? `sc_${scId}` : null;

        if (
          seenWorkshopKeys.has(nameCityKey) ||
          seenWorkshopKeys.has(nameAddrKey) ||
          (scIdKey && seenWorkshopKeys.has(scIdKey))
        ) {
          continue;
        }

        seenWorkshopKeys.add(nameCityKey);
        seenWorkshopKeys.add(nameAddrKey);
        if (scIdKey) seenWorkshopKeys.add(scIdKey);

        const canonicalId = item.service_center_id || item.id || item.branch_id || nameCityKey;

        uniqueList.push({
          ...item,
          id: canonicalId,
          service_center_id: item.service_center_id || canonicalId,
          branch_id: item.branch_id || canonicalId,
        });
      }

      const enriched = uniqueList.map((center) => {
        let dist = null;
        let isDriving = false;
        if (userLoc && center.latitude != null && center.longitude != null) {
          dist = estimateUrbanDrivingKm(userLoc.lat, userLoc.lng, center.latitude, center.longitude);
          isDriving = true;
        } else if (center.distance_km != null) {
          dist = Number(center.distance_km);
        }
        return {
          ...center,
          distance_km: dist,
          is_driving_route: isDriving,
        };
      });

      let filtered = enriched.filter((center) => {
        if (selectedCity && selectedCity !== 'all') {
          const normSelected = normalizePakistaniCity(selectedCity);
          const normCenter = normalizePakistaniCity(center.city);

          const isDirectMatch =
            normCenter.toLowerCase() === normSelected.toLowerCase() ||
            normalizeText(center.city).includes(normSelected.toLowerCase()) ||
            normSelected.toLowerCase().includes(normalizeText(center.city)) ||
            normalizeText(center.address || '').includes(normSelected.toLowerCase()) ||
            ((normSelected.toLowerCase() === 'islamabad' || normSelected.toLowerCase() === 'rawalpindi') &&
             (normCenter.toLowerCase() === 'islamabad' || normCenter.toLowerCase() === 'rawalpindi'));

          if (!isDirectMatch) {
            const userNormCity = normalizePakistaniCity(detectedCity || userLoc?.city || '', userLoc?.lat, userLoc?.lng);
            const isSameMetro = userNormCity && normCenter.toLowerCase() === userNormCity.toLowerCase();
            const isWithinRadius = userLoc && center.distance_km != null && center.distance_km <= (Number(radiusKm) || 20);

            if (!(isSameMetro && isWithinRadius)) {
              return false;
            }
          }
        }

        if (userLoc && radiusKm !== 'all' && Number.isFinite(Number(radiusKm))) {
          const maxRadius = Number(radiusKm);
          if (center.distance_km == null || center.distance_km > maxRadius) {
            return false;
          }
        }

        if (specialty) {
          const specs = Array.isArray(center.specialties) ? center.specialties : [];
          if (!specs.some((s) => normalizeText(s).includes(normalizeText(specialty)))) {
            return false;
          }
        }

        if (serviceType) {
          const svcs = [
            ...(Array.isArray(center.services_supported) ? center.services_supported : []),
            ...(Array.isArray(center.services) ? center.services : []),
          ];
          if (!svcs.some((s) => normalizeText(s).includes(normalizeText(serviceType)))) {
            return false;
          }
        }

        if (searchQuery.trim()) {
          const q = normalizeText(searchQuery);
          const nameMatch = normalizeText(center.name).includes(q);
          const addressMatch = normalizeText(center.address).includes(q);
          const cityMatch = normalizeText(center.city).includes(q);
          const specsMatch = (center.specialties || []).some((s) => normalizeText(s).includes(q));
          const svcsMatch = (center.services_supported || center.services || []).some((s) => normalizeText(s).includes(q));
          if (!nameMatch && !addressMatch && !cityMatch && !specsMatch && !svcsMatch) {
            return false;
          }
        }

        return true;
      });

      filtered.sort((a, b) => {
        if (userLoc) {
          const distA = a.distance_km ?? 99999;
          const distB = b.distance_km ?? 99999;
          if (Math.abs(distA - distB) > 0.05) {
            return distA - distB;
          }
        }
        return (Number(b.rating) || 0) - (Number(a.rating) || 0);
      });

      setCenters(filtered);
    } catch {
      setCenters([]);
    } finally {
      setLoading(false);
    }
  }, [userLoc, radiusKm, selectedCity, specialty, serviceType, searchQuery]);

  useEffect(() => {
    loadCenters();
  }, [loadCenters]);

  const handleRouteCalculated = useCallback(({ distanceKm, durationMin, center }) => {
    if (!distanceKm || !center) return;
    setSelectedCenter((prev) => {
      if (!prev || !isSameWorkshop(prev, center)) return prev;
      return {
        ...prev,
        distance_km: distanceKm,
        driving_distance_km: distanceKm,
        driving_duration_min: durationMin,
        is_driving_route: true,
      };
    });
    setCenters((prevList) =>
      prevList.map((item) => {
        if (isSameWorkshop(item, center)) {
          return {
            ...item,
            distance_km: distanceKm,
            driving_distance_km: distanceKm,
            driving_duration_min: durationMin,
            is_driving_route: true,
          };
        }
        return item;
      })
    );
  }, []);

  const handleSelectCenter = useCallback(async (payload) => {
    if (payload && payload.action === 'request' && payload.center) {
      const c = payload.center;
      const centerId = c.service_center_id || c.id || c.branch_id;
      if (centerId) {
        navigate(`/dashboard/maintenance/new?centerId=${centerId}`);
      }
      return;
    }

    const center = payload;
    if (!center) return;
    setSelectedCenter(center);

    if (userLoc?.lat && userLoc?.lng && center.latitude && center.longitude) {
      try {
        const road = await fetchRoadDrivingDistance(
          userLoc.lat,
          userLoc.lng,
          Number(center.latitude),
          Number(center.longitude)
        );
        if (road && road.distanceKm) {
          setSelectedCenter((prev) =>
            prev && isSameWorkshop(prev, center)
              ? {
                  ...prev,
                  distance_km: road.distanceKm,
                  driving_distance_km: road.distanceKm,
                  driving_duration_min: road.durationMin,
                  is_driving_route: true,
                }
              : prev
          );
          setCenters((prev) =>
            prev.map((c) => {
              if (isSameWorkshop(c, center)) {
                return {
                  ...c,
                  distance_km: road.distanceKm,
                  driving_distance_km: road.distanceKm,
                  driving_duration_min: road.durationMin,
                  is_driving_route: true,
                };
              }
              return c;
            })
          );
        }
      } catch (err) {
        console.warn('Road distance calculation failed:', err);
      }
    }
  }, [navigate, userLoc]);

  const handleResetFilters = () => {
    setSelectedCity('');
    setRadiusKm(20);
    setSearchQuery('');
    setServiceType('');
    setSpecialty('');
    setSelectedCenter(null);
  };

  const nearestCenter = centers.find((c) => Number.isFinite(c.distance_km));

  return (
    <div className="w-full max-w-7xl mx-auto space-y-5 pb-12 animate-fadeIn">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/90 shadow-xs">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Find Repair Shops
            </h1>
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
              <Sparkles size={12} className="text-blue-600" />
              Verified Mechanics
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Find trusted repair shops near you, check distances, and book an appointment.
          </p>
        </div>

        <div className="flex items-center flex-wrap gap-2.5">
          {userLoc ? (
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-emerald-50/80 border border-emerald-200 text-emerald-800 text-xs font-medium">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <span>Location Active{detectedCity ? `: ${detectedCity}` : ''}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl bg-slate-100 border border-slate-200 text-slate-600 text-xs">
              <AlertCircle size={13} className="text-amber-500" />
              <span>Location Off · Select City or Detect Location</span>
            </div>
          )}

          <button
            type="button"
            onClick={requestUserLocation}
            disabled={locating}
            className="inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-2xl text-xs sm:text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 transition-all shadow-xs cursor-pointer"
          >
            <Navigation size={14} className={locating ? 'animate-spin' : ''} />
            <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
          </button>
        </div>
      </div>

      {locationPermission === 'denied' && (
        <div className="flex items-center gap-3 p-3.5 sm:p-4 rounded-2xl bg-amber-50/90 border border-amber-200 text-amber-900 text-xs sm:text-sm">
          <AlertCircle size={18} className="text-amber-600 shrink-0" />
          <div className="flex-1">
            <strong>Location access is disabled in your browser.</strong> You can browse centers by picking your city below, search your street address directly, or re-enable location permissions in your browser settings.
          </div>
        </div>
      )}

      <GoogleLocationBar
        currentLocation={userLoc}
        onLocationSelect={handleUserLocationChange}
        onLocateMe={() => requestUserLocation(true)}
        locating={locating}
        placeholder="Search street, area, or landmark (e.g. F-10 Markaz, Gulberg III, DHA Phase 5)..."
      />

      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-slate-200/90 shadow-xs space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          <div className="sm:col-span-2 lg:col-span-2 relative">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Search Issue or Workshop
            </label>
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. Brake squeal, oil leak, clutch..."
                className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-slate-200/90 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              City
            </label>
            <div className="relative">
              <MapPin size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
              <select
                value={selectedCity}
                onChange={(e) => setSelectedCity(e.target.value)}
                className="w-full pl-8 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200/90 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all cursor-pointer truncate"
              >
                {detectedCity && (
                  <option value={detectedCity}>📍 Current City: {detectedCity}</option>
                )}
                <option value="">🌐 All Pakistan Cities</option>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Distance Radius
            </label>
            <select
              value={radiusKm}
              onChange={(e) => setRadiusKm(e.target.value === 'all' ? 'all' : Number(e.target.value))}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200/90 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all cursor-pointer"
            >
              <option value={5}>Within 5 km</option>
              <option value={10}>Within 10 km</option>
              <option value={20}>Within 20 km (Default)</option>
              <option value={35}>Within 35 km</option>
              <option value={50}>Within 50 km</option>
              <option value={100}>Within 100 km</option>
              <option value="all">All / Any Radius</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
              Specialty
            </label>
            <select
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm rounded-xl border border-slate-200/90 bg-slate-50 focus:bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all cursor-pointer"
            >
              <option value="">All Specialties</option>
              <option value="Engine">Engine & Transmission</option>
              <option value="Brakes">Brakes & ABS</option>
              <option value="Electrical">Electrical & Battery</option>
              <option value="AC/Heating">AC & Climate Control</option>
              <option value="Suspension">Suspension & Steering</option>
              <option value="Bodywork">Bodywork & Paint</option>
              <option value="Tires">Tires & Alignment</option>
              <option value="Diagnostics">OBD-II Diagnostics</option>
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-semibold text-slate-400 mr-1">Quick Radius:</span>
            {[5, 10, 20, 35, 50, 'all'].map((km) => (
              <button
                key={km}
                type="button"
                onClick={() => setRadiusKm(km)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  radiusKm === km
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                }`}
              >
                {km === 'all' ? 'All' : `${km} km`}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {(selectedCity || searchQuery || specialty || serviceType || radiusKm !== 20) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Reset Filters</span>
              </button>
            )}

            {nearestCenter && userLoc && (
              <button
                type="button"
                onClick={() => setSelectedCenter(nearestCenter)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200/80 hover:bg-blue-100 transition-all cursor-pointer"
              >
                <Navigation size={12} className="text-blue-600" />
                <span>Nearest: {nearestCenter.name} ({nearestCenter.distance_km} km)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
        <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-600">
          <span className="font-bold text-slate-900">{centers.length}</span> service centers found
          {selectedCity ? (
            <>
              <span>in <strong className="text-slate-900">{normalizePakistaniCity(selectedCity)}</strong></span>
              <button
                type="button"
                onClick={() => setSelectedCity('')}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer ml-1"
              >
                (View All Pakistan)
              </button>
            </>
          ) : (
            detectedCity && (
              <button
                type="button"
                onClick={() => setSelectedCity(detectedCity)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-800 hover:underline cursor-pointer ml-1"
              >
                (Show {normalizePakistaniCity(detectedCity)} Only)
              </button>
            )
          )}
          {userLoc && radiusKm !== 'all' && (
            <span className="text-slate-500">• within {radiusKm} km</span>
          )}
        </div>

        <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200/80 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode('split')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'split' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Columns2 size={14} />
            <span className="hidden sm:inline">Split View</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <LayoutGrid size={14} />
            <span>Cards</span>
          </button>
          <button
            type="button"
            onClick={() => setViewMode('map')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              viewMode === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Map size={14} />
            <span>Map</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 flex flex-col items-center justify-center gap-3 bg-white rounded-3xl border border-slate-200/90 shadow-xs">
          <Loader />
          <p className="text-xs sm:text-sm text-slate-500 font-medium">Scanning nearby service centers...</p>
        </div>
      ) : centers.length === 0 ? (
        <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-dashed border-slate-300 shadow-xs space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
            <MapPin size={24} />
          </div>
          <div className="space-y-1 max-w-md mx-auto">
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              No service centers found in this range
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              {radiusKm !== 'all' && userLoc
                ? `No workshops within ${radiusKm} km of your GPS location. Try widening the radius filter to 50 km or 100 km.`
                : selectedCity
                ? `No service centers listed in ${selectedCity} right now. Select another city or clear the city filter.`
                : 'Select your city from the dropdown or click "Use My GPS Location" to find nearby workshops.'}
            </p>
          </div>
          <div className="flex items-center justify-center gap-3 pt-2">
            {radiusKm !== 'all' && userLoc && (
              <button
                type="button"
                onClick={() => setRadiusKm(50)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs cursor-pointer"
              >
                Expand Radius to 50 km
              </button>
            )}
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-all cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          {viewMode === 'split' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-5 rounded-3xl overflow-hidden border border-slate-200/90 shadow-xs bg-white sticky top-20">
                <React.Suspense fallback={<div className="h-[480px] flex items-center justify-center text-xs text-slate-400">Loading Map...</div>}>
                  <MapView
                    centers={centers}
                    userLat={userLoc?.lat}
                    userLng={userLoc?.lng}
                    userAccuracy={userLoc?.accuracy}
                    userAddress={userLoc?.address}
                    onUserLocationChange={handleUserLocationChange}
                    draggableUser={true}
                    radiusKm={radiusKm}
                    selectedCenter={selectedCenter || nearestCenter}
                    onSelectCenter={handleSelectCenter}
                    onRouteCalculated={handleRouteCalculated}
                    onLocateMe={() => requestUserLocation(true)}
                    height="480px"
                  />
                </React.Suspense>
              </div>

              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {centers.map((center, idx) => {
                  const centerKey = center.branch_id || center.id || center.service_center_id || `center-${idx}`;
                  const isSel = isSameWorkshop(center, selectedCenter);
                  return (
                    <React.Suspense key={centerKey} fallback={<div className="p-6 bg-white rounded-2xl animate-pulse" />}>
                      <ServiceCenterCard
                        center={center}
                        isSelected={!!isSel}
                        onSelect={handleSelectCenter}
                        onViewMenu={(c) => setSelectedCenterMenu(c)}
                      />
                    </React.Suspense>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === 'grid' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {centers.map((center, idx) => {
                const centerKey = center.branch_id || center.id || center.service_center_id || `center-${idx}`;
                const isSel = isSameWorkshop(center, selectedCenter);
                return (
                  <React.Suspense key={centerKey} fallback={<div className="p-6 bg-white rounded-2xl animate-pulse" />}>
                    <ServiceCenterCard
                      center={center}
                      isSelected={!!isSel}
                      onSelect={handleSelectCenter}
                      onViewMenu={(c) => setSelectedCenterMenu(c)}
                    />
                  </React.Suspense>
                );
              })}
            </div>
          )}

          {viewMode === 'map' && (
            <div className="space-y-4">
              <div className="rounded-3xl overflow-hidden border border-slate-200/90 shadow-xs bg-white">
                <React.Suspense fallback={<div className="h-[520px] flex items-center justify-center text-xs text-slate-400">Loading Map...</div>}>
                  <MapView
                    centers={centers}
                    userLat={userLoc?.lat}
                    userLng={userLoc?.lng}
                    userAccuracy={userLoc?.accuracy}
                    userAddress={userLoc?.address}
                    onUserLocationChange={handleUserLocationChange}
                    draggableUser={true}
                    radiusKm={radiusKm}
                    selectedCenter={selectedCenter || nearestCenter}
                    onSelectCenter={handleSelectCenter}
                    onRouteCalculated={handleRouteCalculated}
                    onLocateMe={() => requestUserLocation(true)}
                    height="520px"
                  />
                </React.Suspense>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {centers.slice(0, 6).map((center, idx) => {
                  const centerKey = center.branch_id || center.id || center.service_center_id || `center-${idx}`;
                  const isSel = isSameWorkshop(center, selectedCenter);
                  return (
                    <React.Suspense key={centerKey} fallback={<div className="p-6 bg-white rounded-2xl animate-pulse" />}>
                      <ServiceCenterCard
                        center={center}
                        isSelected={!!isSel}
                        onSelect={handleSelectCenter}
                        onViewMenu={(c) => setSelectedCenterMenu(c)}
                      />
                    </React.Suspense>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {selectedCenterMenu && (
        <Modal
          isOpen={!!selectedCenterMenu}
          onClose={() => setSelectedCenterMenu(null)}
          title={`${selectedCenterMenu.name} — Service Menu & Prices`}
          size="lg"
        >
          <div className="space-y-4">
            
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-slate-900 text-sm">{selectedCenterMenu.name}</p>
                <p className="text-slate-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{selectedCenterMenu.address || selectedCenterMenu.city}, {selectedCenterMenu.city}</span>
                </p>
              </div>

              {selectedCenterMenu.distance_km != null && (
                <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-center shrink-0">
                  <span className="text-[10px] text-slate-400 font-bold uppercase block">Distance</span>
                  <span className="font-black text-blue-700 font-mono text-sm">{selectedCenterMenu.distance_km.toFixed(1)} km</span>
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
              <button
                type="button"
                onClick={() => setMenuTab('standard')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                  menuTab === 'standard'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                Workshop Services & Care Menu ({(selectedCenterMenu.services || selectedCenterMenu.services_menu)?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('emergency')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                  menuTab === 'emergency'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Emergency Roadside Rates</span>
              </button>
            </div>

            {menuTab === 'standard' && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {(!selectedCenterMenu.services || selectedCenterMenu.services.length === 0) ? (
                  <p className="text-xs text-slate-400 text-center py-8">No customized services listed yet.</p>
                ) : (
                  (selectedCenterMenu.services || selectedCenterMenu.services_menu).map((item, idx) => {
                    const sName = typeof item === 'object' ? item.name : item;
                    const sPrice = typeof item === 'object' && item.price ? item.price : 2500;
                    const sDesc = typeof item === 'object' ? item.description : 'Standard workshop maintenance procedure.';
                    const sDuration = typeof item === 'object' ? item.duration : '45 mins';

                    return (
                      <div 
                        key={idx}
                        className="bg-white border border-slate-200 rounded-xl p-3.5 hover:border-blue-300 transition-colors flex items-start justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-black text-slate-900">{sName}</h4>
                            <span className="text-[10px] text-slate-400 bg-slate-100 px-2 py-0.5 rounded font-mono">
                              {sDuration}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                            {sDesc}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-black text-blue-700 font-mono block">
                            PKR {Number(sPrice).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              const centerId = selectedCenterMenu.id || selectedCenterMenu.service_center_id || selectedCenterMenu.branch_id;
                              setSelectedCenterMenu(null);
                              navigate(`/dashboard/maintenance/new?centerId=${centerId}&service=${encodeURIComponent(sName)}&price=${encodeURIComponent(sPrice)}&desc=${encodeURIComponent(sDesc || '')}`);
                            }}
                            className="mt-1.5 px-3 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Book This
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {menuTab === 'emergency' && (
              <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                {(!selectedCenterMenu.emergency_services || selectedCenterMenu.emergency_services.length === 0) ? (
                  <p className="text-xs text-slate-400 text-center py-8">Standard emergency roadside rates apply.</p>
                ) : (
                  selectedCenterMenu.emergency_services.map((eSrv, idx) => {
                    const baseFee = Number(eSrv.base_fee) || 600;
                    const surcharge = Number(eSrv.emergency_surcharge) || 300;
                    const totalFee = baseFee + surcharge;
                    return (
                      <div 
                        key={idx}
                        className="bg-white border border-slate-200 rounded-xl p-3.5 hover:border-amber-300 transition-colors flex items-start justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h4 className="text-xs font-black text-slate-900">{eSrv.title || eSrv.type}</h4>
                            <span className="text-[10px] text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded font-bold">
                              SOS Dispatch
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                            {eSrv.description}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-1 font-mono">
                            <span>Base: PKR {baseFee}</span>
                            <span>•</span>
                            <span>Urgent Surcharge: PKR {surcharge}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-sm font-black text-amber-600 font-mono block">
                            PKR {totalFee.toLocaleString()}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCenterMenu(null);
                              navigate('/dashboard/emergency');
                            }}
                            className="mt-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 text-[11px] font-bold rounded-lg transition-colors cursor-pointer"
                          >
                            Request SOS
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <div className="text-[11px] text-slate-500 flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                <span>Verified rates set directly by workshop management</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCenterMenu(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>

          </div>
        </Modal>
      )}
    </div>
  );
}
