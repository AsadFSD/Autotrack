const routeDistanceCache = new Map();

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

export const calculateHaversineDistance = haversineKm;

export function estimateUrbanDrivingKm(lat1, lon1, lat2, lon2) {
  const straight = haversineKm(lat1, lon1, lat2, lon2);
  if (straight == null) return null;
  if (straight <= 0.3) return straight;
  const factor = straight < 3 ? 1.45 : straight < 10 ? 1.35 : 1.25;
  return Math.round(straight * factor * 10) / 10;
}

export async function fetchRoadDrivingDistance(originLat, originLng, destLat, destLng, signal) {
  if (originLat == null || originLng == null || destLat == null || destLng == null) {
    return null;
  }

  const oLat = Number(originLat);
  const oLng = Number(originLng);
  const dLat = Number(destLat);
  const dLng = Number(destLng);

  if (!Number.isFinite(oLat) || !Number.isFinite(oLng) || !Number.isFinite(dLat) || !Number.isFinite(dLng)) {
    return null;
  }

  const cacheKey = `${oLat.toFixed(4)},${oLng.toFixed(4)}->${dLat.toFixed(4)},${dLng.toFixed(4)}`;
  if (routeDistanceCache.has(cacheKey)) {
    return routeDistanceCache.get(cacheKey);
  }

  const timeoutPromise = new Promise((_, reject) =>
    setTimeout(() => reject(new Error('Routing timeout')), 4500)
  );

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=false`;
    const fetchPromise = fetch(url, { signal }).then((res) => {
      if (!res.ok) throw new Error(`HTTP error ${res.status}`);
      return res.json();
    });

    const data = await Promise.race([fetchPromise, timeoutPromise]);

    if (data.code === 'Ok' && data.routes && data.routes.length > 0) {
      const roadMeters = data.routes[0].distance;
      const durationSeconds = data.routes[0].duration;

      const result = {
        distanceKm: Math.round((roadMeters / 1000) * 10) / 10,
        durationMin: Math.max(1, Math.round(durationSeconds / 60)),
        isRoadRoute: true,
      };

      routeDistanceCache.set(cacheKey, result);
      return result;
    }
  } catch {
  }

  const fallbackKm = estimateUrbanDrivingKm(oLat, oLng, dLat, dLng);
  return {
    distanceKm: fallbackKm,
    durationMin: Math.max(2, Math.round((fallbackKm || 1) * 2.2)),
    isRoadRoute: false,
    isFallback: true,
  };
}

const geocodeCache = new Map();
const searchCache = new Map();

export const USER_LOCATION_STORAGE_KEY = 'autotrack_user_location';

export function getSavedUserLocation() {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  try {
    const raw = localStorage.getItem(USER_LOCATION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Number.isFinite(parsed.lat) || !Number.isFinite(parsed.lng)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveUserAccurateLocation(locData = {}) {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const payload = {
      lat: Number(locData.lat),
      lng: Number(locData.lng),
      address: locData.address || '',
      city: locData.city || '',
      displayName: locData.displayName || locData.address || '',
      accuracy: locData.accuracy != null ? Number(locData.accuracy) : 25,
      source: locData.source || 'manual',
      isManual: locData.isManual ?? true,
      timestamp: Date.now()
    };
    localStorage.setItem(USER_LOCATION_STORAGE_KEY, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('autotrack-location-updated', { detail: payload }));
    return payload;
  } catch {
  }
}

export async function reverseGeocodeLocation(lat, lng) {
  if (lat == null || lng == null) return null;
  const numLat = Number(lat);
  const numLng = Number(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return null;

  const cacheKey = `${numLat.toFixed(5)},${numLng.toFixed(5)}`;
  if (geocodeCache.has(cacheKey)) {
    return geocodeCache.get(cacheKey);
  }

  const fallbackCity = getNearestPakistaniCity(numLat, numLng);

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4000);

    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(numLat)}&lon=${encodeURIComponent(numLng)}&accept-language=en`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'AutoTrack-App/1.0'
      }
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (data && data.address) {
        const addr = data.address;
        const rawCandidateCity =
          addr.city ||
          addr.town ||
          addr.municipality ||
          addr.county ||
          addr.state_district ||
          addr.village ||
          addr.suburb ||
          fallbackCity;

        const detectedCity = normalizePakistaniCity(rawCandidateCity, lat, lng) || fallbackCity;

        const parts = [];
        if (addr.road || addr.street || addr.footway) parts.push(addr.road || addr.street || addr.footway);
        if (addr.suburb && addr.suburb !== addr.city && addr.suburb !== detectedCity) parts.push(addr.suburb);
        if (addr.neighbourhood && !parts.includes(addr.neighbourhood)) parts.push(addr.neighbourhood);
        if (addr.commercial && !parts.includes(addr.commercial)) parts.push(addr.commercial);
        if (detectedCity && !parts.includes(detectedCity)) parts.push(detectedCity);

        const cleanAddress = parts.length > 0 ? parts.join(', ') : (data.display_name || `${detectedCity}, Pakistan`);

        const result = {
          city: detectedCity,
          nearestCity: fallbackCity,
          address: cleanAddress,
          displayName: data.display_name || cleanAddress,
          rawAddress: addr,
          postcode: addr.postcode || '',
        };

        geocodeCache.set(cacheKey, result);
        return result;
      }
    }
  } catch {
  }

  const fallbackResult = {
    city: fallbackCity,
    nearestCity: fallbackCity,
    address: `${fallbackCity}, Pakistan`,
    displayName: `${fallbackCity}, Pakistan`
  };
  geocodeCache.set(cacheKey, fallbackResult);
  return fallbackResult;
}

export async function searchAddressLocation(query) {
  if (!query || typeof query !== 'string' || !query.trim()) return [];
  const q = query.trim();

  const cacheKey = q.toLowerCase();
  if (searchCache.has(cacheKey)) {
    return searchCache.get(cacheKey);
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);

    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=6&accept-language=en&countrycodes=pk,ae,sa`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'AutoTrack-App/1.0'
      }
    });
    clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data)) {
        const results = data.map((item) => {
          const lat = parseFloat(item.lat);
          const lng = parseFloat(item.lon);
          const parts = (item.display_name || '').split(',').map((s) => s.trim());
          const title = parts.slice(0, 2).join(', ') || item.display_name;
          const subtitle = parts.slice(2).join(', ');
          const nearestCity = getNearestPakistaniCity(lat, lng);

          return {
            id: item.place_id || `${lat},${lng}`,
            label: title,
            description: subtitle,
            displayName: item.display_name,
            address: title,
            city: nearestCity,
            lat,
            lng,
            importance: item.importance || 0,
          };
        });

        searchCache.set(cacheKey, results);
        return results;
      }
    }
  } catch {
  }

  const localMatches = Object.entries(PAKISTAN_CITIES)
    .filter(([name]) => name.toLowerCase().includes(q.toLowerCase()))
    .map(([name, info]) => ({
      id: name,
      label: name,
      description: 'City in Pakistan',
      displayName: `${name}, Pakistan`,
      address: name,
      city: name,
      lat: info.lat,
      lng: info.lng,
      importance: 0.9,
    }));

  return localMatches;
}

async function getIpFallbackLocation() {
  const providers = [
    async () => {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3500);
      const res = await fetch('https://ipwho.is/', { signal: controller.signal });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error('ipwho failed');
      const data = await res.json();
      if (data && data.success && Number.isFinite(data.latitude) && Number.isFinite(data.longitude)) {
        return {
          lat: data.latitude,
          lng: data.longitude,
          city: data.city || data.region,
          accuracy: 5000,
          source: 'ip'
        };
      }
      throw new Error('Invalid IP payload');
    }
  ];

  for (const provider of providers) {
    try {
      const res = await provider();
      if (res && Number.isFinite(res.lat) && Number.isFinite(res.lng)) {
        return res;
      }
    } catch {
    }
  }
  return null;
}

export async function getUserAccurateLocation(options = {}) {
  const {
    forceFresh = false,
    useSaved = true,
    requireReverse = true,
  } = options;

  if (useSaved && !forceFresh) {
    const saved = getSavedUserLocation();
    if (saved && (saved.isManual || (Date.now() - (saved.timestamp || 0) < 3 * 3600 * 1000))) {
      return saved;
    }
  }

  let finalLat = null;
  let finalLng = null;
  let finalAccuracy = 25;
  let source = 'wifi';
  let isApproximate = false;

  const queryBrowserGeolocation = (enableHigh, timeoutMs) => {
    return new Promise((resolve, reject) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        return reject(new Error('Geolocation unsupported'));
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy || 20,
        }),
        (err) => reject(err),
        {
          enableHighAccuracy: enableHigh,
          timeout: timeoutMs,
          maximumAge: enableHigh ? 0 : 120000,
        }
      );
    });
  };

  try {
    const highPos = await queryBrowserGeolocation(true, 5000);
    finalLat = highPos.lat;
    finalLng = highPos.lng;
    finalAccuracy = highPos.accuracy;
    source = highPos.accuracy <= 50 ? 'gps' : 'wifi';
  } catch {
    try {
      const stdPos = await queryBrowserGeolocation(false, 7000);
      finalLat = stdPos.lat;
      finalLng = stdPos.lng;
      finalAccuracy = stdPos.accuracy || 150;
      source = 'wifi';
      isApproximate = finalAccuracy > 100;
    } catch {
      try {
        const ipPos = await getIpFallbackLocation();
        if (ipPos) {
          finalLat = ipPos.lat;
          finalLng = ipPos.lng;
          finalAccuracy = ipPos.accuracy || 5000;
          source = 'ip';
          isApproximate = true;
        }
      } catch {
      }
    }
  }

  if (finalLat == null || finalLng == null) {
    const saved = getSavedUserLocation();
    if (saved) {
      return saved;
    }
    finalLat = 33.6844;
    finalLng = 73.0479;
    finalAccuracy = 10000;
    source = 'fallback';
    isApproximate = true;
  }

  let address = '';
  let city = '';
  let displayName = '';

  if (requireReverse) {
    try {
      const geo = await reverseGeocodeLocation(finalLat, finalLng);
      if (geo) {
        address = geo.address || '';
        city = normalizePakistaniCity(geo.city || geo.nearestCity || '', finalLat, finalLng);
        displayName = geo.displayName || address;
      }
    } catch {
      city = getNearestPakistaniCity(finalLat, finalLng);
      address = `${city}, Pakistan`;
      displayName = address;
    }
  } else {
    city = getNearestPakistaniCity(finalLat, finalLng);
    address = `${city}, Pakistan`;
    displayName = address;
  }

  const result = {
    lat: finalLat,
    lng: finalLng,
    accuracy: finalAccuracy,
    source,
    isApproximate,
    address,
    city,
    displayName,
    timestamp: Date.now()
  };
  saveUserAccurateLocation({ ...result, isManual: false });

  return result;
}
export async function getStrictCurrentPosition(options = {}) {
  try {
    const pos = await getUserAccurateLocation({
      forceFresh: options.forceFresh || false,
      useSaved: options.useSaved ?? true,
      requireReverse: false,
    });
    return {
      lat: pos.lat,
      lng: pos.lng,
      accuracy: pos.accuracy,
      altitude: null,
      timestamp: pos.timestamp || Date.now(),
      source: pos.source,
      isApproximate: pos.isApproximate,
    };
  } catch (err) {
    throw err;
  }
}

export function getGoogleMapsDirectionsUrl(originLat, originLng, destLat, destLng) {
  if (originLat && originLng && destLat && destLng) {
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${originLat},${originLng}`)}&destination=${encodeURIComponent(`${destLat},${destLng}`)}&travelmode=driving`;
  }
  if (destLat && destLng) {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${destLat},${destLng}`)}`;
  }
  return 'https://maps.google.com';
}

export const PAKISTAN_CITIES = {
  'Multan': { name: 'Multan', lat: 30.1990, lng: 71.4680 },
  'Lahore': { name: 'Lahore', lat: 31.5204, lng: 74.3587 },
  'Islamabad': { name: 'Islamabad', lat: 33.6844, lng: 73.0479 },
  'Rawalpindi': { name: 'Rawalpindi', lat: 33.5651, lng: 73.0169 },
  'Karachi': { name: 'Karachi', lat: 24.8607, lng: 67.0011 },
  'Faisalabad': { name: 'Faisalabad', lat: 31.4285, lng: 73.1165 },
  'Peshawar': { name: 'Peshawar', lat: 34.0084, lng: 71.5342 },
  'Quetta': { name: 'Quetta', lat: 30.1845, lng: 66.9984 },
  'Gujranwala': { name: 'Gujranwala', lat: 32.1617, lng: 74.1883 },
  'Sialkot': { name: 'Sialkot', lat: 32.4945, lng: 74.5229 },
  'Hyderabad': { name: 'Hyderabad', lat: 25.3960, lng: 68.3578 },
  'Bahawalpur': { name: 'Bahawalpur', lat: 29.3544, lng: 71.6911 },
  'Sargodha': { name: 'Sargodha', lat: 32.0836, lng: 72.6711 },
  'Sukkur': { name: 'Sukkur', lat: 27.7052, lng: 68.8574 }
};

export function normalizePakistaniCity(rawCity, lat = null, lng = null) {
  if (!rawCity && (lat == null || lng == null)) return '';

  if (lat != null && lng != null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    const pCity = getNearestPakistaniCity(lat, lng);
    const pCoords = PAKISTAN_CITIES[pCity];
    if (pCoords) {
      const dist = haversineKm(lat, lng, pCoords.lat, pCoords.lng);
      if (dist != null && dist <= 45) {
        return pCity;
      }
    }
  }

  if (!rawCity) return '';

  let str = String(rawCity).trim();
  const lower = str.toLowerCase();

  for (const knownCity of Object.keys(PAKISTAN_CITIES)) {
    const kLower = knownCity.toLowerCase();
    const wordBoundaryRegex = new RegExp(`(^|[\\s,.-])${kLower}([\\s,.-]|$)`, 'i');
    if (wordBoundaryRegex.test(lower) || lower.startsWith(kLower) || lower.includes(kLower)) {
      return knownCity;
    }
  }

  const stripped = str
    .replace(/\b(city\s+tehsil|cantonment\s+tehsil|cantt\s+tehsil|saddar\s+tehsil|tehsil|taluka|district|division|cantonment|cantt|capital\s+territory|metropolitan\s+corporation|sub-division)\b/gi, '')
    .replace(/\b(city\s+of|district\s+of)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  for (const knownCity of Object.keys(PAKISTAN_CITIES)) {
    if (stripped.toLowerCase() === knownCity.toLowerCase()) {
      return knownCity;
    }
  }

  return stripped || str;
}

export function getNearestPakistaniCity(lat, lng, candidateCityNames = null) {
  const numLat = Number(lat);
  const numLng = Number(lng);

  const validCandidateNames = Array.isArray(candidateCityNames) && candidateCityNames.length > 0
    ? candidateCityNames.map(c => String(c).trim()).filter(Boolean)
    : null;

  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) {
    return validCandidateNames?.[0] || 'Islamabad';
  }

  let nearestCity = validCandidateNames?.[0] || 'Islamabad';
  let minDistance = Infinity;

  const cityEntries = Object.entries(PAKISTAN_CITIES).filter(([cityName]) => {
    if (!validCandidateNames) return true;
    return validCandidateNames.some(c => c.toLowerCase() === cityName.toLowerCase());
  });

  const entriesToUse = cityEntries.length > 0 ? cityEntries : Object.entries(PAKISTAN_CITIES);

  for (const [cityName, info] of entriesToUse) {
    const dist = haversineKm(numLat, numLng, info.lat, info.lng);
    if (dist != null && dist < minDistance) {
      minDistance = dist;
      nearestCity = cityName;
    }
  }

  return nearestCity;
}

export function guessCityFromCoordinates(lat, lng, candidateCityNames = null) {
  const nearest = getNearestPakistaniCity(lat, lng, candidateCityNames);
  const cityInfo = PAKISTAN_CITIES[nearest] || { name: nearest, lat: Number(lat) || 33.6844, lng: Number(lng) || 73.0479 };
  return {
    city: nearest,
    nearestCity: nearest,
    lat: cityInfo.lat,
    lng: cityInfo.lng
  };
}

export function isLocationInCityOrMetro(centerCity, centerAddress, selectedFilter, distanceKm = null) {
  if (!selectedFilter || selectedFilter === 'all') return true;

  const target = String(selectedFilter).trim();
  const normTarget = normalizePakistaniCity(target).toLowerCase();
  const cCity = String(centerCity || '').trim();
  const normCity = normalizePakistaniCity(cCity).toLowerCase();
  const cAddr = String(centerAddress || '').trim().toLowerCase();

    if (normCity && normTarget && normCity === normTarget) {
    return true;
  }

  if (
    cCity.toLowerCase() === target.toLowerCase() ||
    cAddr.includes(normTarget) ||
    cAddr.includes(target.toLowerCase()) ||
    cCity.toLowerCase().includes(normTarget) ||
    normTarget.includes(cCity.toLowerCase())
  ) {
    return true;
  }

  if (
    (normTarget === 'islamabad' || normTarget === 'rawalpindi') &&
    (normCity === 'islamabad' || normCity === 'rawalpindi')
  ) {
    return true;
  }

  if (distanceKm != null && distanceKm <= 35) {
    return true;
  }

  return false;
}

