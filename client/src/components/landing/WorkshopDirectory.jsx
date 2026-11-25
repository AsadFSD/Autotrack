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
  UserPlus,
  Wrench,
  Tag,
  DollarSign,
  ArrowUpDown,
  Info,
  X,
  ShieldAlert,
  ArrowRight
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { serviceCentersAPI } from '../../features/servicecenters/serviceCentersAPI';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import Modal from '../common/Modal';
import { haversineKm, isLocationInCityOrMetro, normalizePakistaniCity } from '../../utils/distanceUtils';

export function parseSpecialties(center) {
  let list = [];
  if (Array.isArray(center.specialties) && center.specialties.length > 0) {
    list = center.specialties;
  } else if (typeof center.specialties === 'string') {
    const clean = center.specialties.replace(/^\{|\}$/g, '').trim();
    if (clean) {
      list = clean.split(',').map(s => s.replace(/^"|"$/g, '').trim()).filter(Boolean);
    }
  }

  if (list.length === 0) {
    if (Array.isArray(center.services_supported) && center.services_supported.length > 0) {
      list = center.services_supported;
    } else if (Array.isArray(center.services) && center.services.length > 0) {
      list = center.services.map(s => typeof s === 'object' ? s.name : s);
    } else if (typeof center.services === 'string') {
      const clean = center.services.replace(/^\{|\}$/g, '').trim();
      if (clean) {
        list = clean.split(',').map(s => s.replace(/^"|"$/g, '').trim()).filter(Boolean);
      }
    }
  }

  return list.length > 0 ? list : ['Engine Diagnostics', 'Scheduled Care', 'Brake Systems'];
}

export default function WorkshopDirectory({
  searchQuery,
  onSearchChange,
  userCoords,
  detectedCity = '',
  availableCities = [],
  onSetCity,
  onDetectLocation,
  locationLoading,
  onSelectCenterForBooking
}) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [centers, setCenters] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedServiceFilter, setSelectedServiceFilter] = useState('all');
  const [selectedCityFilter, setSelectedCityFilter] = useState(detectedCity ? normalizePakistaniCity(detectedCity) : 'all');
  const [maxPriceFilter, setMaxPriceFilter] = useState('all');
  const [sortBy, setSortBy] = useState('distance'); 
  const [citiesList, setCitiesList] = useState([]);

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
    } catch { }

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
    if (detectedCity) {
      setSelectedCityFilter(normalizePakistaniCity(detectedCity));
    }
  }, [detectedCity]);

  const handleOpenDirectory = (targetPath = '/dashboard/service-centers') => {
    if (isAuthenticated) {
      navigate(targetPath);
    } else {
      navigate('/login', { state: { from: { pathname: targetPath } } });
    }
  };

  useEffect(() => {
    let isMounted = true;
    async function loadServiceCenters() {
      try {
        setLoading(true);
        let rawList = [];
        try {
          const data = await serviceCentersAPI.getAll();
          rawList = Array.isArray(data) ? data : (data?.centers || data?.data || []);
        } catch (apiErr) {
          console.warn('Backend API service centers notice:', apiErr.message);
        }

        const seenKeys = new Set();
        const dedupedList = [];
        for (const item of rawList) {
          if (!item) continue;
          const nameNorm = String(item.name || '').trim().toLowerCase();
          const cityNorm = String(item.city || '').trim().toLowerCase();
          const key = `${nameNorm}::${cityNorm}`;
          if (seenKeys.has(key)) continue;
          seenKeys.add(key);
          dedupedList.push(item);
        }

        if (isMounted) {
          setCenters(dedupedList);

          let dbCityList = [];
          if (Array.isArray(availableCities) && availableCities.length > 0) {
            dbCityList = availableCities;
          } else {
            try {
              const citiesRes = await serviceCentersAPI.getCities();
              if (Array.isArray(citiesRes?.cities) && citiesRes.cities.length > 0) {
                dbCityList = citiesRes.cities;
              }
            } catch { }
          }

          if (dbCityList.length === 0) {
            dbCityList = Array.from(new Set(dedupedList.map(c => c.city).filter(Boolean)));
          }

          setCitiesList(dbCityList);
        }
      } catch (err) {
        console.warn('Failed to load service centers:', err);
        if (isMounted) {
          setCenters([]);
          setCitiesList([]);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadServiceCenters();
    return () => { isMounted = false; };
  }, [availableCities]);

  const centersWithMeta = centers.map((center) => {
    const lat = center.latitude ?? center.lat;
    const lng = center.longitude ?? center.lng;
    const distance_km = userCoords && lat != null && lng != null
      ? haversineKm(userCoords.lat, userCoords.lng, lat, lng)
      : null;

    const serviceList = (Array.isArray(center.services) && center.services.length > 0)
      ? center.services
      : (Array.isArray(center.services_menu) ? center.services_menu : []);
    const prices = serviceList
      .map(s => typeof s === 'object' ? Number(s.price) : null)
      .filter(p => p != null && !isNaN(p) && p > 0);

    const minPrice = center.minPrice || (prices.length > 0 ? Math.min(...prices) : 1200);
    const maxPrice = center.maxPrice || (prices.length > 0 ? Math.max(...prices) : 6500);

    return {
      ...center,
      computed_lat: lat,
      computed_lng: lng,
      distance_km,
      minPrice,
      maxPrice,
      serviceList
    };
  });

  const filteredCenters = centersWithMeta.filter((center) => {
    if (selectedCityFilter !== 'all') {
      const matchesCity = isLocationInCityOrMetro(center.city, center.address, selectedCityFilter, center.distance_km);
      if (!matchesCity) return false;
    }
    if (selectedServiceFilter !== 'all') {
      const services = center.services_supported || center.services || [];
      const specialties = center.specialties || [];
      const sNames = services.map(s => typeof s === 'object' ? s.name : s);
      const matches = sNames.some(s => String(s).toLowerCase().includes(selectedServiceFilter.toLowerCase())) ||
        specialties.some(s => String(s).toLowerCase().includes(selectedServiceFilter.toLowerCase()));
      if (!matches) return false;
    }
    if (maxPriceFilter !== 'all') {
      const maxLimit = Number(maxPriceFilter);
      if (center.minPrice > maxLimit) return false;
    }
    if (searchQuery && searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const name = (center.name || '').toLowerCase();
      const city = (center.city || '').toLowerCase();
      const address = (center.address || '').toLowerCase();
      const specialties = (center.specialties || []).join(' ').toLowerCase();
      const servicesStr = (center.services || []).map(s => typeof s === 'object' ? `${s.name} ${s.description}` : s).join(' ').toLowerCase();
      if (!name.includes(q) && !city.includes(q) && !address.includes(q) && !specialties.includes(q) && !servicesStr.includes(q)) {
        return false;
      }
    }
    return true;
  });

  const sortedCenters = [...filteredCenters].sort((a, b) => {
    if (sortBy === 'price_asc') {
      return a.minPrice - b.minPrice;
    }
    if (sortBy === 'price_desc') {
      return b.minPrice - a.minPrice;
    }
    if (sortBy === 'rating') {
      return (Number(b.rating) || 0) - (Number(a.rating) || 0);
    }
    if (a.distance_km != null && b.distance_km != null) {
      return a.distance_km - b.distance_km;
    }
    return (Number(b.rating) || 0) - (Number(a.rating) || 0);
  });

  const formatPKR = (amt) => `PKR ${Number(amt || 0).toLocaleString()}`;

  return (
    <section id="service-centers" className="py-16 bg-slate-50/50 border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">

        <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4 reveal-on-scroll">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 mb-2.5 shadow-2xs">
              <Building2 className="w-3.5 h-3.5 text-blue-600" />
              <span>Service Center Directory & Price Menus</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Compare Automotive <span className="text-blue-600">Workshops & Prices</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
              Browse verified service centers, view transparent price menus, and book directly.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onDetectLocation}
              disabled={locationLoading}
              className="px-3.5 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-xl shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Navigation className={`w-3.5 h-3.5 text-blue-600 ${locationLoading ? 'animate-spin' : ''}`} />
              <span>{userCoords ? `City: ${detectedCity}` : 'Detect GPS'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenDirectory('/dashboard/service-centers')}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-sm shadow-blue-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Center Directory</span>
            </button>

            <Link
              to="/service-center/signup"
              className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-xl shadow-2xs transition-colors flex items-center gap-1.5"
            >
              <Wrench className="w-3.5 h-3.5 text-emerald-400" />
              <span>Register Workshop</span>
            </Link>
          </div>
        </div>



        <div className="bg-white border border-slate-200 rounded-2xl p-4 mb-6 shadow-2xs flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs">

            <div className="flex items-center gap-1.5 text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold">City:</span>
              <select
                value={selectedCityFilter}
                onChange={(e) => {
                  setSelectedCityFilter(e.target.value);
                  if (onSetCity && e.target.value !== 'all') onSetCity(e.target.value);
                }}
                className="bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer font-medium"
              >
                <option value="all">All Cities</option>
                {citiesList.map((city) => (
                  <option key={city} value={city}>{city}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-slate-700">
              <Filter className="w-3.5 h-3.5 text-slate-400" />
              <span className="font-bold">Category:</span>
              <select
                value={selectedServiceFilter}
                onChange={(e) => setSelectedServiceFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer font-medium"
              >
                <option value="all">All Categories</option>
                <option value="oil">Oil Change & Lubrication</option>
                <option value="brake">Brakes & Suspension</option>
                <option value="diagnostic">Diagnostics & Tuning</option>
                <option value="ac">Air Conditioning</option>
                <option value="alignment">Wheel Alignment & Tires</option>
                <option value="hybrid">Hybrid & Electrical</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-slate-700">
              <ArrowUpDown className="w-3.5 h-3.5 text-blue-600" />
              <span className="font-bold">Sort By:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-blue-50/50 border border-blue-200 text-blue-900 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer font-bold"
              >
                <option value="distance">Nearest Distance (GPS)</option>
                <option value="price_asc">Price: Low to High (Cheapest First)</option>
                <option value="price_desc">Price: High to Low (Premium First)</option>
                <option value="rating">Top Rated (Customer Reviews)</option>
              </select>
            </div>

            <div className="flex items-center gap-1.5 text-slate-700">
              <Tag className="w-3.5 h-3.5 text-emerald-600" />
              <span className="font-bold">Max Price:</span>
              <select
                value={maxPriceFilter}
                onChange={(e) => setMaxPriceFilter(e.target.value)}
                className="bg-slate-50 border border-slate-200 text-slate-900 text-xs rounded-xl px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-600 cursor-pointer font-medium"
              >
                <option value="all">Any Price</option>
                <option value="1500">Under PKR 1,500</option>
                <option value="3000">Under PKR 3,000</option>
                <option value="5000">Under PKR 5,000</option>
                <option value="8000">Under PKR 8,000</option>
              </select>
            </div>

          </div>

          <div className="text-xs text-slate-500 font-medium">
            Showing <span className="font-black text-slate-900">{sortedCenters.length}</span> workshops in {selectedCityFilter === 'all' ? 'Pakistan' : selectedCityFilter}
          </div>
        </div>

        {loading ? (
          <div className="py-12 text-center">
            <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <p className="text-xs text-slate-500">Loading service centers & price menus...</p>
          </div>
        ) : sortedCenters.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center max-w-md mx-auto shadow-2xs">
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
                setSortBy('distance');
                if (onSearchChange) onSearchChange('');
              }}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {sortedCenters.map((center) => {
              const serviceItems = (Array.isArray(center.services) && center.services.length > 0)
                ? center.services
                : (Array.isArray(center.services_menu) ? center.services_menu : []);
              return (
                <div
                  key={center.id || center.name}
                  className="bg-white border border-slate-200/90 rounded-2xl p-5 hover:border-blue-300 shadow-2xs hover:shadow-lg transition-all duration-200 flex flex-col justify-between group reveal-on-scroll"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div>
                        <h3 className="text-base font-black text-slate-900 leading-snug group-hover:text-blue-600 transition-colors">
                          {center.name}
                        </h3>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
                          <MapPin className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                          <span className="truncate">{center.address || center.city}</span>
                        </div>
                      </div>

                      {center.distance_km != null && (
                        <span className="shrink-0 text-xs font-semibold text-blue-600 font-mono flex items-center gap-1">
                          <Navigation className="w-2.5 h-2.5" />
                          <span>{center.distance_km < 1 ? '< 1 km' : `${center.distance_km.toFixed(1)} km`}</span>
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-3 py-2 border-y border-slate-100 my-3 text-xs text-slate-600">
                      <div className="flex items-center gap-1 font-bold text-slate-900">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                        <span>{Number(center.rating || 4.8).toFixed(1)}</span>
                        {center.reviews_count && (
                          <span className="text-slate-400 text-[11px] font-normal font-sans">({center.reviews_count})</span>
                        )}
                      </div>

                      <span className="text-slate-300">•</span>
                      <span className="text-slate-700 font-semibold">{center.city}</span>
                      <span className="text-slate-300">•</span>

                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        <span>{center.is_open !== false ? 'Open Now' : 'Closed'}</span>
                      </span>
                    </div>

                    <div className="bg-slate-50 border border-slate-100 rounded-xl p-3 mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Tag className="w-4 h-4 text-emerald-600 shrink-0" />
                        <div>
                          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider block">Service Pricing</span>
                          <span className="text-xs font-black text-slate-900 font-mono">
                            From {formatPKR(center.minPrice)}
                          </span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => setSelectedCenterMenu(center)}
                        className="text-[11px] font-black text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                      >
                        View Menu & Prices →
                      </button>
                    </div>

                    {serviceItems.length > 0 && (
                      <div className="space-y-1.5 mb-4 text-xs">
                        {serviceItems.slice(0, 3).map((srv, idx) => (
                          <div key={srv.id || idx} className="flex items-center justify-between py-0.5 text-slate-600">
                            <span className="truncate pr-2">{typeof srv === 'object' ? srv.name : srv}</span>
                            <span className="font-bold text-slate-900 font-mono shrink-0">
                              {formatPKR(typeof srv === 'object' && srv.price ? srv.price : (center.minPrice || 2500))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectCenterForBooking(center)}
                      className="py-2.5 px-3 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Calendar className="w-3.5 h-3.5" />
                      <span>Book Slot</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setSelectedCenterMenu(center)}
                      className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <span>Full Menu</span>
                      <ArrowRight className="w-3 h-3 text-slate-500" />
                    </button>
                  </div>

                </div>
              );
            })}
          </div>
        )}

      </div>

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
                  <span>{selectedCenterMenu.address}, {selectedCenterMenu.city}</span>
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
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${menuTab === 'standard'
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
              >
                Workshop Services & Care Menu ({((Array.isArray(selectedCenterMenu.services) && selectedCenterMenu.services.length > 0) ? selectedCenterMenu.services : (selectedCenterMenu.services_menu || []))?.length || 0})
              </button>
              <button
                type="button"
                onClick={() => setMenuTab('emergency')}
                className={`px-4 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${menuTab === 'emergency'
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
                {(!((Array.isArray(selectedCenterMenu.services) && selectedCenterMenu.services.length > 0) ? selectedCenterMenu.services : selectedCenterMenu.services_menu) || ((Array.isArray(selectedCenterMenu.services) && selectedCenterMenu.services.length > 0) ? selectedCenterMenu.services : selectedCenterMenu.services_menu).length === 0) ? (
                  <p className="text-xs text-slate-400 text-center py-8">No customized services listed yet.</p>
                ) : (
                  ((Array.isArray(selectedCenterMenu.services) && selectedCenterMenu.services.length > 0) ? selectedCenterMenu.services : selectedCenterMenu.services_menu).map((item, idx) => {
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
                            {formatPKR(sPrice)}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCenterMenu(null);
                              onSelectCenterForBooking(selectedCenterMenu);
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
                    const totalFee = (Number(eSrv.base_fee) || 600) + (Number(eSrv.emergency_surcharge) || 300);
                    return (
                      <div
                        key={idx}
                        className="bg-amber-50/50 border border-amber-200 rounded-xl p-3.5 flex items-start justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <h4 className="text-xs font-black text-slate-900">{eSrv.title}</h4>
                          <p className="text-[11px] text-slate-600 mt-0.5">{eSrv.description}</p>
                          <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500 font-mono">
                            <span>Base: {formatPKR(eSrv.base_fee)}</span>
                            <span>•</span>
                            <span>Surcharge: {formatPKR(eSrv.emergency_surcharge)}</span>
                          </div>
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-xs text-slate-400 uppercase font-bold block text-[10px]">Total Rate</span>
                          <span className="text-sm font-black text-amber-900 font-mono">
                            {formatPKR(totalFee)}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            <div className="flex items-center justify-between pt-3 border-t border-slate-100">
              <span className="text-xs text-slate-500 font-medium">
                * Prices include standard workshop labor and VAT where applicable.
              </span>
              <button
                type="button"
                onClick={() => {
                  const center = selectedCenterMenu;
                  setSelectedCenterMenu(null);
                  onSelectCenterForBooking(center);
                }}
                className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-2xs cursor-pointer flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Reserve Appointment</span>
              </button>
            </div>

          </div>
        </Modal>
      )}

    </section>
  );
}
