import React, { useState, useEffect, useRef } from 'react';
import { Search, MapPin, Navigation, Crosshair, X, Check, Loader2, AlertCircle } from 'lucide-react';
import { searchAddressLocation, reverseGeocodeLocation, saveUserAccurateLocation } from '../../utils/distanceUtils';

export default function GoogleLocationBar({
  currentLocation,
  onLocationSelect,
  onLocateMe,
  locating = false,
  className = '',
  placeholder = 'Search address, sector, or landmark (e.g. F-10 Markaz, Gulberg III)...',
  showMapHint = true
}) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);
  const debounceTimerRef = useRef(null);

  useEffect(() => {
    function handleClickOutside(e) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleInputChange = (e) => {
    const val = e.target.value;
    setQuery(val);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }

    if (!val || val.trim().length < 2) {
      setSuggestions([]);
      setIsOpen(false);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    debounceTimerRef.current = setTimeout(async () => {
      try {
        const results = await searchAddressLocation(val);
        setSuggestions(results || []);
        setIsOpen(true);
      } catch (err) {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 300);
  };

  const handleSelectSuggestion = async (item) => {
    setQuery('');
    setIsOpen(false);
    setSuggestions([]);

    const lat = item.lat;
    const lng = item.lng;
    let address = item.address || item.label;
    let city = item.city;

    try {
      const geo = await reverseGeocodeLocation(lat, lng);
      if (geo) {
        address = geo.address || address;
        city = geo.city || city;
      }
    } catch {}

    const payload = {
      lat,
      lng,
      address,
      city,
      displayName: item.displayName || address,
      accuracy: 15,
      source: 'search',
      isManual: true,
    };

    saveUserAccurateLocation(payload);
    if (typeof onLocationSelect === 'function') {
      onLocationSelect(payload);
    }
  };

  const currentLabel =
    currentLocation?.address ||
    (currentLocation?.city ? `${currentLocation.city}, Pakistan` : null);

  const isApproximate = currentLocation?.isApproximate || (currentLocation?.accuracy && currentLocation.accuracy > 150);

  return (
    <div className={`relative w-full ${className}`} ref={dropdownRef}>
      <div className="flex items-center gap-2 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-1.5 focus-within:border-blue-500 focus-within:ring-2 focus-within:ring-blue-100 transition-all">
        <div className="pl-2.5 text-blue-600 flex items-center shrink-0">
          <Search size={16} className="text-slate-400" />
        </div>

        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          onFocus={() => {
            if (suggestions.length > 0) setIsOpen(true);
          }}
          placeholder={placeholder}
          className="w-full py-1.5 px-2 text-xs sm:text-sm text-slate-800 placeholder-slate-400 bg-transparent outline-none font-medium"
        />

        {query && (
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setSuggestions([]);
              setIsOpen(false);
            }}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X size={14} />
          </button>
        )}

        {isSearching && (
          <div className="pr-2 text-blue-600 shrink-0">
            <Loader2 size={16} className="animate-spin" />
          </div>
        )}

        {onLocateMe && (
          <button
            type="button"
            onClick={onLocateMe}
            disabled={locating}
            title="Detect precise location"
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold transition-all shrink-0 cursor-pointer border border-blue-200/60"
          >
            <Crosshair size={14} className={locating ? 'animate-spin text-blue-600' : 'text-blue-600'} />
            <span className="hidden sm:inline">{locating ? 'Locating...' : 'Locate Me'}</span>
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-1.5 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden z-50 max-h-72 overflow-y-auto">
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-between">
            <span>Matching Locations</span>
            <span>Select to reposition pin</span>
          </div>
          <div className="divide-y divide-slate-100">
            {suggestions.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSuggestion(item)}
                className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50/70 transition-colors flex items-start gap-2.5 cursor-pointer group"
              >
                <div className="mt-0.5 w-6 h-6 rounded-lg bg-slate-100 group-hover:bg-blue-100 text-slate-500 group-hover:text-blue-600 flex items-center justify-center shrink-0">
                  <MapPin size={13} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 group-hover:text-blue-700 truncate">
                    {item.label}
                  </div>
                  {item.description && (
                    <div className="text-[11px] text-slate-400 truncate">
                      {item.description}
                    </div>
                  )}
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 px-1 text-xs">
        {currentLabel ? (
          <div className="flex items-center gap-1.5 text-slate-600 min-w-0">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
            </span>
            <span className="font-semibold text-slate-800 truncate text-[11px] sm:text-xs">
              📍 {currentLabel}
            </span>
            {currentLocation?.accuracy && (
              <span className="text-[10px] text-slate-400 shrink-0 font-medium">
                (±{Math.round(currentLocation.accuracy)}m)
              </span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <MapPin size={12} />
            <span>No location selected. Search address or click on map.</span>
          </div>
        )}

        {showMapHint && (
          <div className="text-[11px] text-blue-700 font-semibold flex items-center gap-1">
            <Navigation size={11} className="text-blue-500 rotate-45" />
            <span>Click map or drag pin to adjust exact location</span>
          </div>
        )}
      </div>

      {isApproximate && (
        <div className="mt-1.5 px-3 py-1.5 rounded-xl bg-blue-50/70 border border-blue-200/60 text-blue-900 text-[11px] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <AlertCircle size={13} className="text-blue-600 shrink-0" />
            <span>
              <strong>Laptop/Network Location:</strong> Browsers on laptops estimate location via Wi-Fi/IP. You can drag the blue pin on the map or type your exact address above for 100% accuracy.
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
