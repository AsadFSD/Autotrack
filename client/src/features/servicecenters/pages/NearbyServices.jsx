import React, { useEffect, useState, useRef } from 'react';
import { serviceCentersAPI } from '../serviceCentersAPI';
import { useAuth } from '../../../hooks/useAuth';
import Loader from '../../../components/common/Loader';
import { useLocation, useNavigate } from 'react-router-dom';

const MapView = React.lazy(() => import('../components/MapView'));
const ServiceCenterCard = React.lazy(() => import('../components/ServiceCenterCard'));

const DEMO_FALLBACK_CENTERS = [
  { name: 'Prime Auto Care Multan', city: 'Multan', address: 'MDA Colony, Multan', latitude: 30.1990, longitude: 71.4680, rating: 4.8, total_reviews: 142, specialties: ['Engine', 'Electrical', 'Brakes'], services_supported: ['Repair', 'Maintenance', 'Inspection'], availability_status: 'open', estimated_wait_time: '10-20 mins' },
  { name: 'Shahbaz Motors Multan', city: 'Multan', address: 'Khanewal Road, Multan', latitude: 30.1928, longitude: 71.4506, rating: 4.6, total_reviews: 118, specialties: ['AC/Heating', 'Tires', 'Bodywork'], services_supported: ['Repair', 'Maintenance'], availability_status: 'busy', estimated_wait_time: '25-35 mins' },
  { name: 'Metro Wheel & Brake Center Multan', city: 'Multan', address: 'Bosan Road, Multan', latitude: 30.2112, longitude: 71.4878, rating: 4.7, total_reviews: 96, specialties: ['Engine', 'Brakes', 'General Maintenance'], services_supported: ['Inspection', 'Repair'], availability_status: 'open', estimated_wait_time: '15-25 mins' },
  { name: 'Blue Line Garage Multan', city: 'Multan', address: 'Nawan Shehr, Multan', latitude: 30.1694, longitude: 71.5206, rating: 4.5, total_reviews: 84, specialties: ['Electrical', 'Tires', 'AC/Heating'], services_supported: ['Repair', 'Maintenance'], availability_status: 'open', estimated_wait_time: '10-15 mins' },
  { name: 'Al-Madina Auto Service Multan', city: 'Multan', address: 'Vehari Road, Multan', latitude: 30.1834, longitude: 71.4367, rating: 4.4, total_reviews: 76, specialties: ['Engine', 'General Maintenance', 'AC/Heating'], services_supported: ['Repair', 'Diagnostics'], availability_status: 'open', estimated_wait_time: '15-25 mins' },
  { name: 'King Motors Multan', city: 'Multan', address: 'Multan Cantt, Multan', latitude: 30.2145, longitude: 71.4972, rating: 4.7, total_reviews: 91, specialties: ['Electrical', 'Bodywork', 'Suspension'], services_supported: ['Transmission', 'Suspension'], availability_status: 'busy', estimated_wait_time: '20-30 mins' },
  { name: 'Fast Lane Car Clinic Multan', city: 'Multan', address: 'Sher Shah Road, Multan', latitude: 30.1765, longitude: 71.5031, rating: 4.5, total_reviews: 69, specialties: ['Bodywork', 'Tires', 'General Maintenance'], services_supported: ['Paint', 'Tires'], availability_status: 'open', estimated_wait_time: '10-15 mins' },
  { name: 'Grand Auto Care Multan', city: 'Multan', address: 'Abdali Road, Multan', latitude: 30.2056, longitude: 71.4301, rating: 4.6, total_reviews: 103, specialties: ['AC/Heating', 'Brakes', 'Engine'], services_supported: ['Diagnostics', 'Maintenance'], availability_status: 'open', estimated_wait_time: '12-18 mins' },
  { name: 'Starline Garage Multan', city: 'Multan', address: 'Shah Rukn-e-Alam Road, Multan', latitude: 30.2211, longitude: 71.4620, rating: 4.4, total_reviews: 58, specialties: ['Electrical', 'AC/Heating', 'Tires'], services_supported: ['Maintenance', 'Repair'], availability_status: 'open', estimated_wait_time: '15-20 mins' },
  { name: 'Apex Auto Works Multan', city: 'Multan', address: 'Old Bahawalpur Road, Multan', latitude: 30.1708, longitude: 71.4824, rating: 4.8, total_reviews: 112, specialties: ['Engine', 'Bodywork', 'General Maintenance'], services_supported: ['Diagnostics', 'Bodywork'], availability_status: 'open', estimated_wait_time: '10-15 mins' },
  { name: 'Capital Auto Hub', city: 'Islamabad', address: 'F-8 Markaz, Islamabad', latitude: 33.7205, longitude: 73.0579, rating: 4.7, total_reviews: 98, specialties: ['Electrical', 'AC/Heating', 'Tires'], services_supported: ['Repair', 'Maintenance'], availability_status: 'open', estimated_wait_time: '15-25 mins' },
  { name: 'DHA Motors Workshop', city: 'Karachi', address: 'DHA Phase 5, Karachi', latitude: 24.9060, longitude: 67.0885, rating: 4.7, total_reviews: 203, specialties: ['Engine', 'Brakes', 'Bodywork'], services_supported: ['Repair', 'Inspection'], availability_status: 'open', estimated_wait_time: '12-18 mins' },
  { name: 'Lahore Auto Care', city: 'Lahore', address: 'Model Town, Lahore', latitude: 31.5204, longitude: 74.3587, rating: 4.6, total_reviews: 175, specialties: ['Engine', 'Electrical', 'General Maintenance'], services_supported: ['Diagnostics', 'Maintenance'], availability_status: 'open', estimated_wait_time: '10-20 mins' },
  { name: 'Faisal Auto Center', city: 'Faisalabad', address: 'Susan Road, Faisalabad', latitude: 31.4504, longitude: 73.1350, rating: 4.5, total_reviews: 132, specialties: ['Brakes', 'Tires', 'Bodywork'], services_supported: ['Repair', 'Painting'], availability_status: 'busy', estimated_wait_time: '20-30 mins' },
  { name: 'Rawalpindi Service Point', city: 'Rawalpindi', address: 'Murree Road, Rawalpindi', latitude: 33.6007, longitude: 73.0679, rating: 4.6, total_reviews: 89, specialties: ['Engine', 'Transmission', 'Electrical'], services_supported: ['Repair', 'Diagnostics'], availability_status: 'open', estimated_wait_time: '13-22 mins' },
];

const fallbackCities = ['Multan', 'Islamabad', 'Karachi', 'Lahore', 'Rawalpindi', 'Faisalabad'];

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (value) => (value * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeText(value = '') {
  return String(value || '').trim().toLowerCase();
}

function matchesSpecialty(center, specialty) {
  if (!specialty) return true;
  return (center.specialties || []).some((s) => normalizeText(s) === normalizeText(specialty));
}

function matchesService(center, serviceType) {
  if (!serviceType) return true;
  return (center.services_supported || center.services || []).some((service) => normalizeText(service).includes(normalizeText(serviceType)));
}

function matchesIssue(center, issueText) {
  if (!issueText) return true;
  const query = normalizeText(issueText);
  return [center.name, center.address, center.city].some((field) => normalizeText(field).includes(query))
    || (center.specialties || []).some((s) => normalizeText(s).includes(query))
    || (center.services_supported || center.services || []).some((s) => normalizeText(s).includes(query));
}

function matchesCity(center, city) {
  if (!city) return true;
  return normalizeText(center.city) === normalizeText(city);
}

function applyFilters(list = [], { city = '', specialty = '', serviceType = '', issueText = '' }) {
  const normalizedCity = normalizeText(city);
  return list.filter((center) => (
    matchesCity(center, normalizedCity) &&
    matchesSpecialty(center, specialty) &&
    matchesService(center, serviceType) &&
    matchesIssue(center, issueText)
  ));
}

function attachDistances(list = [], userLoc) {
  if (!Array.isArray(list)) return [];
  return list.map((center) => {
    if (!userLoc || !center || center.latitude == null || center.longitude == null) {
      return { ...center, distance_km: center.distance_km ?? null };
    }
    return {
      ...center,
      distance_km: haversineKm(userLoc.lat, userLoc.lng, center.latitude, center.longitude),
    };
  });
}

function sortCenters(list = []) {
  return [...list].sort((a, b) => {
    const ratingDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
    if (ratingDiff !== 0) return ratingDiff;
    const aDistance = Number.isFinite(a.distance_km) ? a.distance_km : Number.MAX_SAFE_INTEGER;
    const bDistance = Number.isFinite(b.distance_km) ? b.distance_km : Number.MAX_SAFE_INTEGER;
    return aDistance - bDistance;
  });
}

const CITY_COORDINATES = [
  { city: 'Multan', lat: 30.1990, lng: 71.4680 },
  { city: 'Islamabad', lat: 33.7205, lng: 73.0579 },
  { city: 'Rawalpindi', lat: 33.6007, lng: 73.0679 },
  { city: 'Lahore', lat: 31.5204, lng: 74.3587 },
  { city: 'Karachi', lat: 24.9060, lng: 67.0885 },
  { city: 'Faisalabad', lat: 31.4504, lng: 73.1350 },
];

function getNearestCity(lat, lng) {
  let closest = 'Multan';
  let minDist = Infinity;
  for (const c of CITY_COORDINATES) {
    const d = haversineKm(lat, lng, c.lat, c.lng);
    if (d < minDist) {
      minDist = d;
      closest = c.city;
    }
  }
  return closest;
}

export default function NearbyServices() {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();
  const [centers, setCenters] = useState([]);
  const [cities, setCities] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userLoc, setUserLoc] = useState(null);
  const [radiusKm, setRadiusKm] = useState(20);
  const [selectedCity, setSelectedCity] = useState(user?.city || 'Multan');
  const [detectedCity, setDetectedCity] = useState(user?.city || 'Multan');
  const [serviceType, setServiceType] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [issueText, setIssueText] = useState('');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [viewMode, setViewMode] = useState('map');
  const [locationError, setLocationError] = useState('');
  const [locationPermission, setLocationPermission] = useState('prompt');
  const locationWatchId = useRef(null);

  const handleSelectCenter = (payload) => {
    // payload can be a center object or an action wrapper { action: 'request', center }
    if (payload && payload.action === 'request' && payload.center) {
      const c = payload.center;
      const centerId = c.service_center_id || c.id || c.branch_id;
      if (centerId) navigate(`/dashboard/maintenance/new?centerId=${centerId}`);
      return;
    }

    const center = payload;
    if (!center) return;
    setSelectedCenter(center);
  };

  const resolveSpecialty = () => {
    const normalized = issueText?.toLowerCase?.() || '';
    if (normalized.includes('engine')) return 'Engine';
    if (normalized.includes('brake') || normalized.includes('brakes')) return 'Brakes';
    if (normalized.includes('electrical') || normalized.includes('battery')) return 'Electrical';
    if (normalized.includes('ac') || normalized.includes('heating') || normalized.includes('cooling')) return 'AC/Heating';
    if (normalized.includes('body') || normalized.includes('dent') || normalized.includes('paint')) return 'Bodywork';
    if (normalized.includes('tire') || normalized.includes('tyre')) return 'Tires';
    if (normalized.includes('maintenance') || normalized.includes('service') || normalized.includes('inspection')) return 'General Maintenance';
    return specialty || null;
  };

  async function fetchNearby(lat, lng, km = radiusKm) {
    setLoading(true);
    try {
      const resolved = resolveSpecialty() || specialty;
      const fallbackCenters = attachDistances(DEMO_FALLBACK_CENTERS, { lat, lng });
      const filters = {
        city: selectedCity || detectedCity || '',
        specialty: resolved,
        serviceType,
        issueText,
      };
      const filteredCenters = applyFilters(fallbackCenters, filters);
      setCenters(sortCenters(filteredCenters));
    } catch (err) {
      console.error(err);
      setCenters(sortCenters(DEMO_FALLBACK_CENTERS));
    }
    setLoading(false);
  }

  async function fetchByCity(city) {
    setLoading(true);
    try {
      const fallbackCenters = attachDistances(DEMO_FALLBACK_CENTERS, userLoc);
      const filteredCenters = applyFilters(fallbackCenters, {
        city,
        specialty,
        serviceType,
        issueText,
      });
      setCenters(sortCenters(filteredCenters));
      setDetectedCity(city);
      setSelectedCity(city);
    } catch (err) {
      console.error(err);
      setCenters(sortCenters(DEMO_FALLBACK_CENTERS));
    }
    setLoading(false);
  }

  async function fetchAllFallback() {
    setLoading(true);
    try {
      const activeCity = selectedCity || detectedCity || '';
      const fallbackCenters = attachDistances(DEMO_FALLBACK_CENTERS, userLoc);
      const filteredCenters = applyFilters(fallbackCenters, {
        city: activeCity,
        specialty,
        serviceType,
        issueText,
      });
      setCenters(sortCenters(filteredCenters));
      setDetectedCity(activeCity);
      setSelectedCity(activeCity);
    } catch (err) {
      console.error('Failed to fetch all centers:', err);
      setCenters(sortCenters(DEMO_FALLBACK_CENTERS));
    }
    setLoading(false);
  }

  const runSearch = async ({ useCityFilter = false } = {}) => {
    if (!isAuthenticated) {
      setCenters([]);
      navigate('/login', {
        state: {
          from: { pathname: '/dashboard/service-centers' },
          pendingSearch: {
            radiusKm,
            serviceType,
            selectedCity,
            issueText,
            specialty: resolveSpecialty(),
          },
        },
      });
      return;
    }

    const activeCity = selectedCity || detectedCity || '';
    const filters = {
      city: activeCity,
      specialty: resolveSpecialty() || specialty,
      serviceType,
      issueText,
    };

    if (useCityFilter || activeCity) {
      setLoading(true);
      try {
        const data = await serviceCentersAPI.getByCity(activeCity);
        const apiCenters = Array.isArray(data.centers) ? data.centers : [];
        const apiWithDistances = attachDistances(apiCenters, userLoc);
        const filteredCenters = applyFilters(apiWithDistances, filters);
        if (filteredCenters.length) {
          setCenters(sortCenters(filteredCenters));
        } else {
          const fallbackCenters = attachDistances(DEMO_FALLBACK_CENTERS, userLoc);
          setCenters(sortCenters(applyFilters(fallbackCenters, filters)));
        }
      } catch (err) {
        console.error(err);
        const fallbackCenters = attachDistances(DEMO_FALLBACK_CENTERS, userLoc);
        setCenters(sortCenters(applyFilters(fallbackCenters, filters)));
      }
      setLoading(false);
      return;
    }

    if (userLoc) {
      await fetchNearby(userLoc.lat, userLoc.lng, radiusKm);
      return;
    }

    await fetchAllFallback();
  };

  const applyNearbyRefresh = () => {
    if (!isAuthenticated) {
      setCenters([]);
      navigate('/login', {
        state: {
          from: { pathname: '/dashboard/service-centers' },
          pendingSearch: {
            radiusKm,
            serviceType,
            selectedCity,
            issueText,
            specialty: resolveSpecialty(),
          },
        },
      });
      return;
    }

    if (userLoc) {
      fetchNearby(userLoc.lat, userLoc.lng, radiusKm);
    } else {
      fetchAllFallback();
    }
  };

  useEffect(() => {
    serviceCentersAPI.getCities()
      .then((d) => setCities(d.cities || []))
      .catch(() => setCities(fallbackCities));
  }, []);

  const updatePermissionState = async () => {
    if (!navigator.permissions) return;
    try {
      const status = await navigator.permissions.query({ name: 'geolocation' });
      setLocationPermission(status.state);
      status.onchange = () => setLocationPermission(status.state);
    } catch {
      // ignore permission query failures
    }
  };

  const clearLocationWatch = () => {
    if (locationWatchId.current != null && navigator.geolocation) {
      navigator.geolocation.clearWatch(locationWatchId.current);
      locationWatchId.current = null;
    }
  };

  const requestUserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      setLocationPermission('denied');
      return;
    }

    updatePermissionState();
    setLocationError('');
    clearLocationWatch();

    locationWatchId.current = navigator.geolocation.watchPosition(
      (position) => {
        setLocationError('');
        setLocationPermission('granted');
        setUserLoc({ lat: position.coords.latitude, lng: position.coords.longitude });
      },
      (error) => {
        if (error.code === error.PERMISSION_DENIED) {
          setLocationPermission('denied');
          setLocationError('Location permission denied. Please allow location in your browser settings.');
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          setLocationError('Location unavailable. Please try again or check your device settings.');
        } else if (error.code === error.TIMEOUT) {
          setLocationError('Location request timed out. Please try again.');
        } else {
          setLocationError(error.message || 'Unable to access your location.');
        }
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
    );
  };

  useEffect(() => {
    requestUserLocation();
    return () => clearLocationWatch();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!userLoc || !isAuthenticated) return;
    if (selectedCity) {
      fetchByCity(selectedCity);
    } else {
      fetchNearby(userLoc.lat, userLoc.lng);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userLoc, isAuthenticated, selectedCity]);

  useEffect(() => {
    if (!isAuthenticated) {
      setCenters([]);
      return;
    }

    const applyPendingSearch = (pending) => {
      setRadiusKm(pending.radiusKm ?? 20);
      setServiceType(pending.serviceType ?? '');
      setSelectedCity(pending.selectedCity ?? '');
      setIssueText(pending.issueText ?? '');
      setSpecialty(pending.specialty ?? '');
      if (pending.selectedCity) {
        fetchByCity(pending.selectedCity);
      } else if (userLoc) {
        fetchNearby(userLoc.lat, userLoc.lng, pending.radiusKm ?? radiusKm);
      } else {
        fetchAllFallback();
      }
    };

    if (location.state?.pendingSearch) {
      applyPendingSearch(location.state.pendingSearch);
      return;
    }

    if (selectedCity) {
      fetchByCity(selectedCity);
      return;
    }

    fetchAllFallback();
  }, [isAuthenticated]); // eslint-disable-line react-hooks/exhaustive-deps

  const availableCities = cities.length ? cities : fallbackCities;

  if (loading) return <Loader />;
  
  const sortedCenters = sortCenters(centers);
  const nearestAvailable = sortedCenters
    .filter((c) => c.availability_status === 'open' || c.availability_status === 'busy')
    .sort((a, b) => (Number(a.distance_km) || 99999) - (Number(b.distance_km) || 99999))[0];

  return (
    <div className="nearby-page">
      <div className="page-header">
        <div>
          <h1>Nearby Service Centers</h1>
          <p className="help-text">Browse verified service centers with straightforward filtering and quick selection.</p>
        </div>
      </div>

      <div className="search-bar" style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem' }}>
        {/* Filters Input Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', width: '100%' }}>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: 12, marginBottom: 4, color: 'var(--muted)' }}>Describe Issue</label>
            <input
              className="input-field"
              value={issueText}
              onChange={(e) => setIssueText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  runSearch();
                }
              }}
              placeholder="e.g. brake squeal, oil leak"
            />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: 12, marginBottom: 4, color: 'var(--muted)' }}>Current City</label>
            <select className="input-field"
              value={selectedCity}
              onChange={(e) => {
                const city = e.target.value;
                setSelectedCity(city);
                if (city) {
                  fetchByCity(city);
                }
              }}
            >
              {availableCities.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: 12, marginBottom: 4, color: 'var(--muted)' }}>Distance Radius</label>
            <select className="input-field" value={radiusKm} onChange={(e) => setRadiusKm(Number(e.target.value))}>
              <option value={10}>10 km</option>
              <option value={20}>20 km</option>
              <option value={35}>35 km</option>
              <option value={50}>50 km</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: 12, marginBottom: 4, color: 'var(--muted)' }}>Service Type</label>
            <select className="input-field"
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
            >
              <option value="">All services</option>
              <option value="repair">Repair</option>
              <option value="maintenance">Maintenance</option>
              <option value="inspection">Inspection</option>
            </select>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <label style={{ fontSize: 12, marginBottom: 4, color: 'var(--muted)' }}>Specialty</label>
            <select className="input-field"
              value={specialty}
              onChange={(e) => setSpecialty(e.target.value)}
            >
              <option value="">All specialties</option>
              <option value="Engine">Engine</option>
              <option value="Brakes">Brakes</option>
              <option value="Electrical">Electrical</option>
              <option value="AC/Heating">AC/Heating</option>
              <option value="Bodywork">Bodywork</option>
              <option value="Tires">Tires</option>
              <option value="General Maintenance">General Maintenance</option>
            </select>
          </div>
        </div>

        {/* Action Buttons Row - Inline & Cleanly Aligned */}
        <div style={{ display: 'flex', gap: '0.625rem', flexWrap: 'wrap', alignItems: 'center', paddingTop: '0.25rem' }}>
          <button className="btn btn-primary" onClick={() => runSearch()} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            🔍 Search in {selectedCity || 'City'}
          </button>

          <button className="btn btn-secondary" onClick={() => {
            const fallbackCity = user?.city || 'Multan';
            setSelectedCity(fallbackCity);
            setServiceType('');
            setSpecialty('');
            setIssueText('');
            if (!isAuthenticated) {
              setCenters([]);
              return;
            }
            fetchByCity(fallbackCity);
          }}>
            Reset Filters
          </button>

          <button className="btn btn-secondary" onClick={() => requestUserLocation()} style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
            📍 Use My GPS Location
          </button>

          {nearestAvailable && (
            <button className="btn btn-secondary" onClick={() => setSelectedCenter(nearestAvailable)} style={{ marginLeft: 'auto' }}>
              ⚡ Nearest: {nearestAvailable.name} ({nearestAvailable.city})
            </button>
          )}
        </div>
      </div>

      <div className="map-toggle-bar" style={{ marginTop: '1rem', display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
        <button className={`btn ${viewMode === 'map' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setViewMode('map')}>
          Map
        </button>
        <button className={`btn ${viewMode === 'list' ? 'btn-primary' : 'btn-secondary'}`} onClick={() => setViewMode('list')}>
          List
        </button>
      </div>

      {(locationError || locationPermission === 'denied') && (
        <div className="card" style={{ marginTop: '1rem', padding: '14px 18px', border: '1px solid var(--warning)', background: 'rgba(254,231,200,0.8)' }}>
          <p style={{ margin: 0, color: 'var(--warning)', fontWeight: 600 }}>
            {locationError
              || (locationPermission === 'denied'
                ? 'Location permission is denied. Update your browser site permissions and try again.'
                : 'Waiting for location permission...')}
          </p>
        </div>
      )}

      {viewMode === 'map' && sortedCenters.length > 0 && (
        <div className="card" style={{ marginTop: '1rem', padding: 0, overflow: 'hidden' }}>
          <React.Suspense fallback={<div style={{ minHeight: 420, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading map...</div>}>
            <MapView
              centers={sortedCenters}
              userLat={userLoc?.lat}
              userLng={userLoc?.lng}
              onSelectCenter={handleSelectCenter}
              selectedCenter={selectedCenter || nearestAvailable}
            />
          </React.Suspense>
        </div>
      )}

      {!isAuthenticated && !loading && centers.length === 0 && (
        <div className="card" style={{ marginTop: '1rem', border: '1px dashed var(--accent)' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>Sign in to search nearby service centers and see live results.</p>
        </div>
      )}

      {!loading && sortedCenters.length === 0 && (
        <div className="card" style={{ marginTop: '1rem', border: '1px dashed var(--accent)' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>
            {detectedCity || selectedCity
              ? `No service centers found in ${selectedCity || detectedCity} right now.`
              : 'Unable to detect your city. Please select your city from the dropdown above to find nearby service centers.'}
          </p>
        </div>
      )}

      <div className="services-table-container" style={{ marginTop: '1rem' }}>
        {sortedCenters.map((c, idx) => {
          const primaryId = c.service_center_id || c.id || c.branch_id || c.name || `center-${idx}`;
          const branchId = c.branch_id ?? idx;
          return (
            <React.Suspense key={`${primaryId}-${branchId}`} fallback={<div>Loading...</div>}>
              <ServiceCenterCard 
                center={c} 
                isSelected={selectedCenter?.branch_id === c.branch_id} 
                onSelect={handleSelectCenter}
              />
            </React.Suspense>
          );
        })}
      </div>

    </div>
  );
}