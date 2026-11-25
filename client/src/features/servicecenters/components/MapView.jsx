import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { Crosshair, Navigation } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

const iconUrl   = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png';
const icon2x    = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png';
const shadowUrl = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png';
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl: icon2x, shadowUrl, iconSize:[25,41], iconAnchor:[12,41] });

const googleUserLocationIcon = L.divIcon({
  className: 'autotrack-user-beacon',
  html: `
    <div style="position: relative; width: 24px; height: 24px; cursor: grab;">
      <div style="position: absolute; top: -6px; left: -6px; width: 36px; height: 36px; border-radius: 50%; background: rgba(37, 99, 235, 0.28); animation: autotrack-pulse 2s infinite ease-out;"></div>
      <div style="position: absolute; top: 0; left: 0; width: 24px; height: 24px; border-radius: 50%; background: #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.35); display: flex; align-items: center; justify-content: center;">
        <div style="width: 14px; height: 14px; border-radius: 50%; background: #2563eb; border: 2px solid #ffffff;"></div>
      </div>
    </div>
  `,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

const centerIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-red.png',
  shadowUrl,
  iconSize: [25,41], iconAnchor: [12,41], popupAnchor: [1,-34],
});

const selectedCenterIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl,
  iconSize: [25,41], iconAnchor: [12,41], popupAnchor: [1,-34],
});

function isSameWorkshop(a, b) {
  if (!a || !b) return false;
  if (a.id && b.id && a.id === b.id) return true;
  if (a.service_center_id && b.service_center_id && a.service_center_id === b.service_center_id) return true;
  if (a.branch_id && b.branch_id && a.branch_id === b.branch_id) return true;
  if (
    a.name &&
    b.name &&
    String(a.name).trim().toLowerCase() === String(b.name).trim().toLowerCase() &&
    String(a.city || '').trim().toLowerCase() === String(b.city || '').trim().toLowerCase()
  ) {
    return true;
  }
  return false;
}

function RecenterMap({ lat, lng, zoom = 12 }) {
  const map = useMap();
  useEffect(() => {
    if (lat !== undefined && lng !== undefined && lat !== null && lng !== null && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
      map.setView([Number(lat), Number(lng)], zoom, { animate: true });
    }
  }, [lat, lng, map, zoom]);
  return null;
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click(e) {
      if (onMapClick) {
        onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng });
      }
    },
  });
  return null;
}

function MapRefGetter({ onReady }) {
  const map = useMap();
  useEffect(() => {
    if (onReady) onReady(map);
  }, [map, onReady]);
  return null;
}

function AutoInvalidateMap({ height, centersCount }) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 100);
    const timer2 = setTimeout(() => {
      map.invalidateSize();
    }, 400);
    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
    };
  }, [map, height, centersCount]);
  return null;
}

export default function MapView({
  centers,
  userLat,
  userLng,
  userAccuracy,
  userAddress,
  onUserLocationChange,
  draggableUser = true,
  onSelectCenter,
  selectedCenter,
  radiusKm = 20,
  height = '420px',
  zoom,
  onMapClick,
  draggableMarker = false,
  onMarkerDragEnd,
  onRouteCalculated,
  showMyLocationButton = true,
  onLocateMe,
}) {
  const [routeCoordinates, setRouteCoordinates] = useState(null);
  const [drivingStats, setDrivingStats] = useState(null);
  const [routeError, setRouteError] = useState('');
  const mapRef = useRef(null);

  const defaultLat = userLat || (centers?.[0]?.latitude ? Number(centers[0].latitude) : 31.5204);
  const defaultLng = userLng || (centers?.[0]?.longitude ? Number(centers[0].longitude) : 74.3587);

  useEffect(() => {
    if (!userLat || !userLng || !selectedCenter?.latitude || !selectedCenter?.longitude) {
      setRouteCoordinates(null);
      setDrivingStats(null);
      setRouteError('');
      return;
    }

    const controller = new AbortController();
    const url = `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${selectedCenter.longitude},${selectedCenter.latitude}?overview=full&geometries=geojson`;

    fetch(url, { signal: controller.signal })
      .then((response) => response.json())
      .then((data) => {
        if (data.code !== 'Ok' || !data.routes?.length) {
          throw new Error(data.message || 'No route found');
        }
        const route = data.routes[0].geometry.coordinates.map(([lng, lat]) => [lat, lng]);
        const distKm = Math.round((data.routes[0].distance / 1000) * 10) / 10;
        const durMin = Math.max(1, Math.round(data.routes[0].duration / 60));

        setRouteCoordinates(route);
        setDrivingStats({ distanceKm: distKm, durationMin: durMin });
        setRouteError('');

        if (typeof onRouteCalculated === 'function') {
          onRouteCalculated({ distanceKm: distKm, durationMin: durMin, center: selectedCenter });
        }
      })
      .catch((error) => {
        if (error.name !== 'AbortError') {
          console.warn('Route fetch failed, using direct path fallback:', error);
          setRouteCoordinates([[userLat, userLng], [selectedCenter.latitude, selectedCenter.longitude]]);
          setRouteError('Direct path shown');
        }
      });

    return () => controller.abort();
  }, [userLat, userLng, selectedCenter?.latitude, selectedCenter?.longitude]);

  const routePoints = routeCoordinates || (userLat && userLng && selectedCenter?.latitude && selectedCenter?.longitude
    ? [[userLat, userLng], [selectedCenter.latitude, selectedCenter.longitude]]
    : null);

  const isDark = typeof document !== 'undefined' && document.documentElement.classList.contains('dark');
  const tileUrl = isDark
    ? 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png'
    : 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
  const attribution = isDark
    ? '&copy; <a href="https://carto.com/attributions">CARTO</a>'
    : '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

  const handleCenterOnUser = () => {
    if (onLocateMe) {
      onLocateMe();
    } else if (mapRef.current && userLat && userLng) {
      mapRef.current.setView([userLat, userLng], 14, { animate: true });
    }
  };

  return (
    <div className="relative w-full overflow-hidden rounded-2xl" style={{ height: height || '420px' }}>
      <style>{`
        @keyframes autotrack-pulse {
          0% { transform: scale(0.6); opacity: 0.8; }
          70% { transform: scale(1.7); opacity: 0; }
          100% { transform: scale(1.7); opacity: 0; }
        }
      `}</style>

      {drivingStats && selectedCenter && (
        <div className="absolute top-3 right-3 z-500 bg-white/95 backdrop-blur-xs border border-blue-200 shadow-md rounded-2xl px-3 py-2 flex items-center gap-2.5 max-w-[90%] sm:max-w-none">
          <div className="w-7 h-7 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs shrink-0">
            🚗
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-extrabold text-slate-900">{drivingStats.distanceKm} km drive</span>
              <span className="text-[10px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded-md">~{drivingStats.durationMin} min</span>
            </div>
            <p className="text-[10px] text-slate-500 m-0 truncate">Road route to {selectedCenter.name}</p>
          </div>
          <a
            href={userLat && userLng
              ? `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${selectedCenter.latitude},${selectedCenter.longitude}&travelmode=driving`
              : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${selectedCenter.latitude},${selectedCenter.longitude}`)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-1 text-[10px] font-bold text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg transition-colors no-underline shrink-0"
          >
            Google Maps ↗
          </a>
        </div>
      )}

      {showMyLocationButton && (userLat || onLocateMe) && (
        <button
          type="button"
          onClick={handleCenterOnUser}
          className="absolute bottom-4 right-4 z-500 bg-white hover:bg-slate-50 text-slate-700 hover:text-blue-600 p-2.5 rounded-xl shadow-lg border border-slate-200 transition-all cursor-pointer flex items-center justify-center group"
          title="Center on my location (or detect GPS)"
        >
          <Crosshair size={18} className="text-blue-600 group-hover:scale-110 transition-transform" />
        </button>
      )}

      <MapContainer
        center={[defaultLat, defaultLng]}
        zoom={zoom || (userLat ? 12 : 5)}
        style={{
          height: '100%',
          width: '100%',
          borderRadius: '12px',
          background: 'var(--surface)',
          position: 'relative',
          zIndex: 0,
          isolation: 'isolate',
        }}
        className="leaflet-map-container"
      >
        <MapRefGetter onReady={(m) => { mapRef.current = m; }} />
        <AutoInvalidateMap height={height} centersCount={centers?.length} />
        <TileLayer
          url={tileUrl}
          attribution={attribution}
        />

        {onMapClick && (
          <MapClickHandler onMapClick={onMapClick} />
        )}

        {userLat && userLng && (
          <>
            <RecenterMap lat={userLat} lng={userLng} zoom={zoom || 12} />

            <Marker
              position={[userLat, userLng]}
              icon={googleUserLocationIcon}
              draggable={draggableUser}
              eventHandlers={{
                dragend: (e) => {
                  const latlng = e.target.getLatLng();
                  if (onUserLocationChange) {
                    onUserLocationChange({ lat: latlng.lat, lng: latlng.lng });
                  }
                },
              }}
            >
              <Popup>
                <div className="font-sans text-xs">
                  <strong className="text-blue-700 flex items-center gap-1 font-bold">
                    <span>📍</span> Your Location
                  </strong>
                  {userAddress && (
                    <p className="text-slate-700 font-semibold m-0 mt-0.5 max-w-[200px]">
                      {userAddress}
                    </p>
                  )}
                  <p className="text-slate-500 m-0 mt-0.5">
                    {userAccuracy ? `Accuracy: ±${Math.round(userAccuracy)}m · ` : ''}
                    Radius: {radiusKm === 'all' ? 'unlimited' : `${radiusKm} km`}
                  </p>
                  <div className="mt-1 pt-1 border-t border-slate-100 text-[10px] text-blue-600 font-bold">
                    ↔ Drag blue pin or click map to refine exact spot
                  </div>
                </div>
              </Popup>
            </Marker>

            <Circle
              center={[userLat, userLng]}
              radius={Math.max(25, Math.min(Number(userAccuracy) || 40, 1500))}
              pathOptions={{
                color: '#3b82f6',
                weight: 1,
                fillColor: '#3b82f6',
                fillOpacity: 0.12,
              }}
            />

            {radiusKm !== 'all' && (
              <Circle
                center={[userLat, userLng]}
                radius={(Number(radiusKm) || 20) * 1000}
                pathOptions={{ color: '#3b82f6', weight: 1.5, dashArray: '4, 6', fillColor: '#3b82f6', fillOpacity: 0.04 }}
              />
            )}

            {routePoints && (
              <Polyline
                positions={routePoints}
                pathOptions={{ color: '#2563eb', weight: 5, opacity: 0.85, lineCap: 'round', lineJoin: 'round' }}
              />
            )}
          </>
        )}

        {(centers || []).map((c, idx) => {
          const isSelected = isSameWorkshop(c, selectedCenter);
          return c.latitude && c.longitude ? (
            <Marker
              key={c.branch_id || c.id || c.service_center_id || `marker-${idx}`}
              position={[c.latitude, c.longitude]}
              icon={isSelected ? selectedCenterIcon : centerIcon}
              draggable={draggableMarker}
              eventHandlers={{
                click: () => onSelectCenter && onSelectCenter(c),
                dragend: (e) => {
                  const marker = e.target;
                  const latlng = marker.getLatLng();
                  if (onMarkerDragEnd) {
                    onMarkerDragEnd({ lat: latlng.lat, lng: latlng.lng });
                  } else if (onMapClick) {
                    onMapClick({ lat: latlng.lat, lng: latlng.lng });
                  }
                },
              }}
            >
              <Popup>
                <div style={{ minWidth: 200, fontFamily: 'inherit' }}>
                  <strong style={{ fontSize: 13, color: '#0f172a' }}>{c.name}</strong><br />
                  <span style={{ color: '#64748b', fontSize: 11 }}>{c.city}{c.address ? ` · ${c.address}` : ''}</span><br />
                  <span style={{ fontSize: 11 }}>⭐ {(Number(c.rating) || 0).toFixed(1)} ({c.total_reviews || 0} reviews)</span>
                  {c.distance_km != null && (
                    <div style={{ marginTop: 4, padding: '3px 6px', background: '#eff6ff', borderRadius: 6, display: 'inline-block' }}>
                      <span style={{ color: '#1d4ed8', fontWeight: 700, fontSize: 11 }}>
                        🚗 {isSelected && drivingStats?.distanceKm ? `${drivingStats.distanceKm} km drive (~${drivingStats.durationMin} min)` : `${Number(c.distance_km).toFixed(1)} km away`}
                      </span>
                    </div>
                  )}
                  {isSelected && <div style={{ marginTop: 4, color: '#059669', fontSize: 11, fontWeight: 700 }}>✓ Selected workshop</div>}
                  {draggableMarker && (
                    <div style={{ marginTop: 6, fontSize: 11, color: '#2563eb', fontWeight: 600 }}>
                      ↔ Drag marker to adjust location
                    </div>
                  )}
                  <div style={{ marginTop: 8, paddingTop: 6, borderTop: '1px solid #e2e8f0' }}>
                    <a
                      href={userLat && userLng
                        ? `https://www.google.com/maps/dir/?api=1&origin=${userLat},${userLng}&destination=${c.latitude},${c.longitude}&travelmode=driving`
                        : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${c.latitude},${c.longitude}`)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: 11, color: '#2563eb', textDecoration: 'none', fontWeight: 600 }}
                    >
                      Open Directions in Google Maps ↗
                    </a>
                  </div>
                </div>
              </Popup>
            </Marker>
          ) : null;
        })}

        {selectedCenter && selectedCenter.latitude && selectedCenter.longitude && (
          <RecenterMap lat={selectedCenter.latitude} lng={selectedCenter.longitude} zoom={zoom || 14} />
        )}
      </MapContainer>
    </div>
  );
}

