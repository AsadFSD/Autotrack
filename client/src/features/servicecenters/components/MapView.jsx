import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle, CircleMarker, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix default marker icons for Vite/webpack
const iconUrl   = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png';
const icon2x    = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png';
const shadowUrl = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png';
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl: icon2x, shadowUrl, iconSize:[25,41], iconAnchor:[12,41] });

const userIcon = new L.Icon({
  iconUrl: 'https://raw.githubusercontent.com/pointhi/leaflet-color-markers/master/img/marker-icon-2x-blue.png',
  shadowUrl,
  iconSize: [25,41], iconAnchor: [12,41], popupAnchor: [1,-34],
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

function RecenterMap({ lat, lng, zoom = 12 }) {
  const map = useMap();
  useEffect(() => { if (lat !== undefined && lng !== undefined && lat !== null && lng !== null) map.setView([lat, lng], zoom, { animate: true }); }, [lat, lng, map, zoom]);
  return null;
}

export default function MapView({ centers, userLat, userLng, onSelectCenter, selectedCenter }) {
  const [routeCoordinates, setRouteCoordinates] = useState(null);
  const [routeError, setRouteError] = useState('');
  const defaultLat = userLat || 30.3753;  // Pakistan center
  const defaultLng = userLng || 69.3451;

  useEffect(() => {
    if (!userLat || !userLng || !selectedCenter?.latitude || !selectedCenter?.longitude) {
      setRouteCoordinates(null);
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
        setRouteCoordinates(route);
        setRouteError('');
      })
      .catch((error) => {
        console.warn('Route fetch failed:', error);
        setRouteCoordinates([[userLat, userLng], [selectedCenter.latitude, selectedCenter.longitude]]);
        setRouteError('Unable to load detailed driving route; showing straight path.');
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

  return (
    <MapContainer
      center={[defaultLat, defaultLng]}
      zoom={userLat ? 12 : 5}
      style={{ height: '420px', width: '100%', borderRadius: '12px', background: 'var(--surface)' }}
      className="leaflet-map-container"
    >
      <TileLayer
        url={tileUrl}
        attribution={attribution}
      />

      {userLat && userLng && (
        <>
          <RecenterMap lat={userLat} lng={userLng} zoom={12} />
          <CircleMarker
            center={[userLat, userLng]}
            pathOptions={{ color: '#dc2626', fillColor: '#dc2626', fillOpacity: 0.95 }}
            radius={8}
          >
            <Popup><strong>📍 Your Location</strong></Popup>
          </CircleMarker>
          <Circle center={[userLat, userLng]} radius={5000} color="#dc2626" fillOpacity={0.08} />
          {routePoints && (
            <Polyline
              positions={routePoints}
              pathOptions={{ color: '#dc2626', weight: 6, opacity: 0.95, lineCap: 'round', lineJoin: 'round' }}
            />
          )}
        </>
      )}

      {(centers || []).map(c => {
        const isSelected = selectedCenter && (selectedCenter.branch_id === c.branch_id || selectedCenter.id === c.id);
        return c.latitude && c.longitude ? (
          <Marker
            key={c.branch_id || c.id}
            position={[c.latitude, c.longitude]}
            icon={isSelected ? selectedCenterIcon : centerIcon}
            eventHandlers={{ click: () => onSelectCenter && onSelectCenter(c) }}
          >
            <Popup>
              <div style={{ minWidth: 180 }}>
                <strong>{c.name}</strong><br />
                <span style={{ color: 'var(--muted)', fontSize: 12 }}>{c.city}</span><br />
                <span>⭐ {(Number(c.rating) || 0).toFixed(1)} ({c.total_reviews || 0} reviews)</span>
                {c.distance_km != null && (
                  <><br /><span style={{ color: 'var(--accent)', fontWeight: 600 }}>{Number(c.distance_km).toFixed(1)} km away</span></>
                )}
                {isSelected && <><br /><strong>Selected branch</strong></>}
                <div style={{ marginTop: 8 }}>
                  <a
                    href={`https://www.google.com/maps?q=${encodeURIComponent(`${c.latitude},${c.longitude}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--accent)', fontWeight: 600, textDecoration: 'none' }}
                  >
                    Open in Google Maps ↗
                  </a>
                </div>
              </div>
            </Popup>
          </Marker>
        ) : null;
      })}

      {selectedCenter && selectedCenter.latitude && selectedCenter.longitude && (
        <RecenterMap lat={selectedCenter.latitude} lng={selectedCenter.longitude} zoom={14} />
      )}
    </MapContainer>
  );
}
