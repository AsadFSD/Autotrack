import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Star, 
  Clock, 
  Calendar, 
  Navigation, 
  Filter, 
  Search, 
  ExternalLink,
  Shield,
  CheckCircle2,
  AlertCircle,
  Car,
  LogIn,
  UserPlus
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { serviceCentersAPI } from '../../features/servicecenters/serviceCentersAPI';

// Default fallback list in case network/offline occurs
const INITIAL_FALLBACK_CENTERS = [
  { id: 'sc-1', name: 'Prime Auto Care', city: 'Multan', address: 'MDA Colony, Multan', phone: '+92 61 4589201', latitude: 30.1990, longitude: 71.4680, rating: 4.8, total_reviews: 14, specialties: ['Engine', 'Brakes', 'Electrical'], services_supported: ['Repair', 'Maintenance', 'Inspection'], status: 'active' },
  { id: 'sc-2', name: 'Shahbaz Motors', city: 'Multan', address: 'Khanewal Road, Multan', phone: '+92 61 4512890', latitude: 30.1928, longitude: 71.4506, rating: 4.6, total_reviews: 9, specialties: ['AC/Heating', 'Suspension', 'Tires'], services_supported: ['Repair', 'Maintenance'], status: 'active' },
  { id: 'sc-3', name: 'Capital Auto Hub', city: 'Islamabad', address: 'F-8 Markaz, Islamabad', phone: '+92 51 2289410', latitude: 33.7205, longitude: 73.0579, rating: 4.7, total_reviews: 18, specialties: ['Electrical', 'AC/Heating', 'Engine Diagnostics'], services_supported: ['Repair', 'Maintenance', 'Inspection'], status: 'active' },
  { id: 'sc-4', name: 'Lahore Auto Care', city: 'Lahore', address: 'Model Town, Lahore', phone: '+92 42 35841290', latitude: 31.5204, longitude: 74.3587, rating: 4.6, total_reviews: 22, specialties: ['Engine', 'Electrical', 'Brakes'], services_supported: ['Repair', 'Maintenance', 'Inspection'], status: 'active' },
  { id: 'sc-5', name: 'DHA Motors Workshop', city: 'Karachi', address: 'DHA Phase 5, Karachi', phone: '+92 21 35892100', latitude: 24.9060, longitude: 67.0885, rating: 4.7, total_reviews: 31, specialties: ['Engine', 'Brakes', 'Suspension'], services_supported: ['Repair', 'Inspection'], status: 'active' },
  { id: 'sc-6', name: 'Faisal Auto Center', city: 'Faisalabad', address: 'Susan Road, Faisalabad', phone: '+92 41 8541290', latitude: 31.4504, longitude: 73.1350, rating: 4.5, total_reviews: 12, specialties: ['Brakes', 'Tires', 'Bodywork'], services_supported: ['Repair', 'Maintenance'], status: 'active' },
  { id: 'sc-7', name: 'Rawalpindi Service Point', city: 'Rawalpindi', address: 'Murree Road, Rawalpindi', phone: '+92 51 4412980', latitude: 33.6007, longitude: 73.0679, rating: 4.6, total_reviews: 15, specialties: ['Engine', 'Transmission', 'Electrical'], services_supported: ['Repair', 'Maintenance', 'Inspection'], status: 'active' }
];

function haversineKm(lat1, lng1, lat2, lng2) {
  if (lat1 == null || lng1 == null || lat2 == null || lng2 == null) return null;
  const toRad = (v) => (v * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function WorkshopDirectory({ 
  searchQuery, 
  onSearchChange,
  userCoords,
  onDetectLocation,
  locationLoading,
  onSelectCenterForBooking
}) {
  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedServiceFilter, setSelectedServiceFilter] = useState('all');
  const [selectedCityFilter, setSelectedCityFilter] = useState('all');
  const [citiesList, setCitiesList] = useState([]);

  useEffect(() => {
    let isMounted = true;
    async function loadServiceCenters() {
      try {
        setLoading(true);
        const data = await serviceCentersAPI.getAll();
        const rawList = Array.isArray(data) ? data : (data?.centers || data?.data || []);
        const listToUse = rawList.length > 0 ? rawList : INITIAL_FALLBACK_CENTERS;
        
        if (isMounted) {
          setCenters(listToUse);
          const uniqueCities = Array.from(new Set(listToUse.map(c => c.city).filter(Boolean))).sort();
          setCitiesList(uniqueCities);
        }
      } catch (err) {
        console.warn('Using fallback service centers list:', err);
        if (isMounted) {
          setCenters(INITIAL_FALLBACK_CENTERS);
          const uniqueCities = Array.from(new Set(INITIAL_FALLBACK_CENTERS.map(c => c.city))).sort();
          setCitiesList(uniqueCities);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadServiceCenters();
    return () => { isMounted = false; };
  }, []);

  // Compute distance for each center if user location is available
  const centersWithDistance = centers.map((center) => {
    const lat = center.latitude ?? center.lat;
    const lng = center.longitude ?? center.lng;
    const distance_km = userCoords && lat != null && lng != null
      ? haversineKm(userCoords.lat, userCoords.lng, lat, lng)
      : null;
    return {
      ...center,
      computed_lat: lat,
      computed_lng: lng,
      distance_km
    };
  });

  // Filter centers
  const filteredCenters = centersWithDistance.filter((center) => {
    // City filter
    if (selectedCityFilter !== 'all' && center.city?.toLowerCase() !== selectedCityFilter.toLowerCase()) {
      return false;
    }
    // Service filter
    if (selectedServiceFilter !== 'all') {
      const services = center.services_supported || center.services || [];
      const specialties = center.specialties || [];
      const matches = services.some(s => s.toLowerCase().includes(selectedServiceFilter.toLowerCase())) ||
                      specialties.some(s => s.toLowerCase().includes(selectedServiceFilter.toLowerCase()));
      if (!matches) return false;
    }
    // Search query
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const name = (center.name || '').toLowerCase();
      const city = (center.city || '').toLowerCase();
      const address = (center.address || '').toLowerCase();
      const specialties = (center.specialties || []).join(' ').toLowerCase();
      const services = (center.services_supported || center.services || []).join(' ').toLowerCase();
      if (!name.includes(q) && !city.includes(q) && !address.includes(q) && !specialties.includes(q) && !services.includes(q)) {
        return false;
      }
    }
    return true;
  });

  // Sort by distance if available, otherwise rating
  const sortedCenters = [...filteredCenters].sort((a, b) => {
    if (userCoords && a.distance_km != null && b.distance_km != null) {
      return a.distance_km - b.distance_km;
    }
    return (Number(b.rating) || 0) - (Number(a.rating) || 0);
  });

  return (
    <section id="service-centers" className="py-14 bg-slate-50 border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 mb-2">
              <Building2 className="w-3.5 h-3.5" />
              <span>Service Center Directory</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Nearby Automotive Service Centers
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Find registered service centers and workshops. Select a center to schedule maintenance.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={locationLoading}
              className="px-3 py-2 bg-white hover:bg-slate-50 border border-slate-300 text-slate-700 text-xs font-semibold rounded-lg shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className={`w-3.5 h-3.5 text-blue-600 ${locationLoading ? 'animate-spin' : ''}`} />
              <span>{userCoords ? 'Update Location' : 'Use Current Location'}</span>
            </button>

            <Link
              to="/service-center/signup"
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg shadow-2xs transition-colors flex items-center gap-1.5"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Register Workshop</span>
            </Link>
          </div>
        </div>

        {/* Filters Bar */}
        <div className="bg-white border border-slate-200 rounded-xl p-3.5 mb-6 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            
            {/* City selector */}
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium">City:</span>
              <select
                value={selectedCityFilter}
                onChange={(e) => setSelectedCityFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="all">All Cities</option>
                {citiesList.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>

            {/* Service filter */}
            <div className="flex items-center gap-1.5 text-xs text-slate-600">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-medium">Service Type:</span>
              <select
                value={selectedServiceFilter}
                onChange={(e) => setSelectedServiceFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-800 text-xs rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
              >
                <option value="all">All Service Categories</option>
                <option value="Maintenance">Routine Maintenance</option>
                <option value="Repair">Mechanical Repair</option>
                <option value="Inspection">Vehicle Inspection</option>
                <option value="Engine">Engine & Diagnostics</option>
                <option value="Brakes">Brakes & Suspension</option>
                <option value="Electrical">Auto Electrical</option>
                <option value="AC">Air Conditioning</option>
              </select>
            </div>

          </div>

          <div className="text-xs text-slate-500">
            Showing <span className="font-bold text-slate-800">{sortedCenters.length}</span> service center{sortedCenters.length === 1 ? '' : 's'}
          </div>
        </div>

        {/* Directory Grid */}
        {loading ? (
          <div className="py-12 text-center">
            <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading service centers...</p>
          </div>
        ) : sortedCenters.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center max-w-md mx-auto">
            <AlertCircle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
            <h3 className="text-sm font-bold text-slate-800 mb-1">No service centers found</h3>
            <p className="text-xs text-slate-500 mb-4">
              Try adjusting your search criteria or resetting the filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCityFilter('all');
                setSelectedServiceFilter('all');
                if (onSearchChange) onSearchChange('');
              }}
              className="px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedCenters.map((center) => (
              <div 
                key={center.id || center.name}
                className="bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 shadow-2xs transition-all flex flex-col justify-between"
              >
                <div>
                  {/* Top Bar: Name, Rating, Distance */}
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900 leading-snug">
                        {center.name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        <span className="truncate">{center.address || center.city}</span>
                      </div>
                    </div>

                    {center.distance_km != null && (
                      <span className="shrink-0 inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200">
                        <Navigation className="w-2.5 h-2.5" />
                        <span>{center.distance_km < 1 ? '< 1 km' : `${center.distance_km.toFixed(1)} km`}</span>
                      </span>
                    )}
                  </div>

                  {/* Badges / Rating */}
                  <div className="flex items-center gap-3 py-2 border-y border-slate-100 my-3 text-xs text-slate-600">
                    <div className="flex items-center gap-1">
                      <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                      <span className="font-bold text-slate-900">{Number(center.rating || 4.5).toFixed(1)}</span>
                      {center.total_reviews && (
                        <span className="text-slate-400 text-[11px]">({center.total_reviews})</span>
                      )}
                    </div>

                    <span className="text-slate-300">•</span>

                    <span className="text-slate-600 font-medium">{center.city}</span>

                    <span className="text-slate-300">•</span>

                    <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-semibold">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                      <span>{center.status === 'suspended' ? 'Suspended' : 'Active'}</span>
                    </span>
                  </div>

                  {/* Supported Services & Specialties */}
                  <div className="space-y-1.5 mb-4">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      Specialties & Services:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {(center.specialties || center.services_supported || ['General Maintenance', 'Diagnostics']).map((spec, i) => (
                        <span 
                          key={i} 
                          className="px-2 py-0.5 bg-slate-100 text-slate-700 text-[11px] rounded-md font-medium"
                        >
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectCenterForBooking(center)}
                    className="py-2 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Request Slot</span>
                  </button>

                  <Link
                    to={`/dashboard/service-centers`}
                    className="py-2 px-3 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 text-center"
                  >
                    <span>View on Map</span>
                    <ExternalLink className="w-3 h-3 text-slate-400" />
                  </Link>
                </div>

              </div>
            ))}
          </div>
        )}

      </div>
    </section>
  );
}
