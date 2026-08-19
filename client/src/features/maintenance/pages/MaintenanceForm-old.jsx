import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useDispatch, useSelector } from 'react-redux';
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { useAuth } from '../../../hooks/useAuth';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import Loader from '../../../components/common/Loader';

const COMMON_SERVICES = [
  'Oil Change',
  'Brake Check',
  'Tyre Rotation',
  'AC Service',
  'Battery Check',
  'General Inspection',
];

export default function MaintenanceForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isEdit = !!id;
  const [loading, setLoading] = useState(false);
  const [vehicles, setVehicles] = useState([]);
  const [serviceCenters, setServiceCenters] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [form, setForm] = useState({
    vehicle_id: '',
    service_type: '',
    custom_service_type: '',
    estimated_daily_km: '',
    interval_miles: '',
    notes: '',
    assigned_to: '',
  });
  const [selectedCenterId, setSelectedCenterId] = useState('');
  const normalizedRole = String(user?.role || '').toUpperCase();
  const isServiceUser = ['SERVICE', 'SERVICE_CENTER', 'MECHANIC', 'ADMIN'].includes(normalizedRole);

  useEffect(() => {
    if (user?.role === 'OWNER') {
      vehiclesAPI.getAll().then(data => setVehicles(data.vehicles || []));
    } else if (['SERVICE_CENTER'].includes(String(user?.role || '').toUpperCase())) {
      // service users see all vehicles? They can select any
      vehiclesAPI.getAll().then(data => setVehicles(data.vehicles || []));
    }
    if (isServiceUser) {
      // Service-side maintenance should always resolve to the current service center.
      serviceCentersAPI.getMine()
        .then((center) => {
          if (center?.id) setSelectedCenterId(center.id);
        })
        .catch(() => {});
    } else if (navigator.geolocation) {
      // Owners can choose a nearby center when creating a new request.
      navigator.geolocation.getCurrentPosition(pos => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        loadNearbyCenters(pos.coords.latitude, pos.coords.longitude);
      });
    }
    if (isEdit) {
      maintenanceAPI.getById(id).then(s => {
        setForm({
          vehicle_id: s.vehicle_id,
          service_type: s.service_type || s.service_name || s.title || '',
          custom_service_type: '',
          estimated_daily_km: s.daily_usage_km || '',
          interval_miles: s.interval_miles || s.next_service_mileage || '',
          notes: s.notes || s.description || '',
          assigned_to: s.assigned_to || '',
        });
      });
    }
  }, [id, isEdit, user, isServiceUser]);

  const loadNearbyCenters = async (lat, lng) => {
    try {
      const data = await serviceCentersAPI.getNearby({ lat, lng, km: 20 });
      setServiceCenters(data.centers || []);
    } catch (err) { /* Failed to fetch nearby centers */ }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    const selectedType = form.service_type === 'custom' ? form.custom_service_type : form.service_type;
    const estimatedDaily = parseFloat(form.estimated_daily_km || '0') || 0;
    const intervalMiles = parseInt(form.interval_miles || '0', 10) || 0;
    const intervalDays = estimatedDaily > 0 && intervalMiles > 0
      ? Math.max(30, Math.ceil(intervalMiles / estimatedDaily))
      : 180;

    const payload = {
      vehicle_id: form.vehicle_id,
      service_name: selectedType || 'General Maintenance',
      service_type: (selectedType || 'custom').toLowerCase().replace(/\s+/g, '_'),
      description: form.notes || null,
      daily_usage_km: estimatedDaily,
      interval_miles: intervalMiles || null,
      interval_days: intervalDays,
      assigned_to: selectedCenterId || null,
    };
    try {
      if (isEdit) {
        await maintenanceAPI.update(id, payload);
      } else {
        await maintenanceAPI.create(payload);
      }
      navigate('/dashboard/maintenance');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save');
    }
    setLoading(false);
  };

  if (loading) return <Loader />;

  return (
    <Card>
      <h1>{isEdit ? 'Edit Maintenance' : 'New Maintenance Request'}</h1>
      <form onSubmit={handleSubmit}>
        <div>
          <label>Vehicle</label>
          <select value={form.vehicle_id} onChange={e => setForm({...form, vehicle_id: e.target.value})} required>
            <option value="">Select vehicle</option>
            {vehicles.map(v => <option key={v.id} value={v.id}>{v.make} {v.model}</option>)}
          </select>
        </div>
        <div>
          <label>Service Type</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem' }}>
            {COMMON_SERVICES.map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setForm({ ...form, service_type: type, custom_service_type: '' })}
                className="btn btn-secondary btn-sm"
                style={{
                  borderColor: form.service_type === type ? 'var(--accent)' : undefined,
                  background: form.service_type === type ? 'var(--bg-secondary)' : undefined
                }}
              >
                {type}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setForm({ ...form, service_type: 'custom' })}
              className="btn btn-secondary btn-sm"
              style={{
                borderColor: form.service_type === 'custom' ? 'var(--accent)' : undefined,
                background: form.service_type === 'custom' ? 'var(--bg-secondary)' : undefined
              }}
            >
              Custom
            </button>
          </div>
          {form.service_type === 'custom' && (
            <input
              value={form.custom_service_type}
              onChange={e => setForm({ ...form, custom_service_type: e.target.value })}
              placeholder="Enter custom service request"
              required
            />
          )}
        </div>
        <div>
          <label>Estimated Drive Every Day (km)</label>
          <input
            type="number"
            min="0"
            value={form.estimated_daily_km}
            onChange={e => setForm({...form, estimated_daily_km: e.target.value})}
            placeholder="e.g. 35"
          />
        </div>
        <div>
          <label>Service Interval Target (km)</label>
          <input
            type="number"
            min="0"
            value={form.interval_miles}
            onChange={e => setForm({...form, interval_miles: e.target.value})}
            placeholder="e.g. 5000"
          />
          <small style={{ color: 'var(--text-secondary)' }}>
            Reminder timing is estimated from daily usage and interval target.
          </small>
        </div>
        <div>
          <label>Notes</label>
          <textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} rows="3" />
        </div>
        {!isServiceUser && userLocation && serviceCenters.length > 0 && (
          <div>
            <label>Select Service Center (near you)</label>
            <select value={selectedCenterId} onChange={e => setSelectedCenterId(e.target.value)}>
              <option value="">-- Choose a center --</option>
              {serviceCenters.map(c => (
                <option
                  key={c.service_center_id || c.id}
                  value={c.service_center_id || c.id}
                >
                  {c.name} ({c.city}) - {c.distance_km?.toFixed(1)} km
                </option>
              ))}
            </select>
          </div>
        )}
        {isServiceUser && selectedCenterId && (
          <p style={{ color: 'var(--text-secondary)' }}>
            Assigned to your current service center.
          </p>
        )}
        <div style={{ marginTop: '1rem', display: 'flex', gap: '1rem' }}>
          <Button type="submit" variant="primary" disabled={loading}>Save</Button>
          <Button type="button" variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}
