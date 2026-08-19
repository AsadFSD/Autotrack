import React, { useState, useEffect } from 'react';
// ✅ FIX 1: Consolidated imports (removed the duplicate line)
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'; 
import { maintenanceAPI } from '../maintenanceAPI';
import { vehiclesAPI } from '../../vehicles/vehiclesAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { useAuth } from '../../../hooks/useAuth';
import '../styles/MaintenanceForm.css';

const COMMON_SERVICES = [
  { label: 'Oil Change', value: 'oil_change' },
  { label: 'Brake Check', value: 'brake_check' },
  { label: 'Tyre Rotation', value: 'tire_rotation' },
  { label: 'AC Service', value: 'ac_service' },
  { label: 'Battery Check', value: 'battery_check' },
  { label: 'Inspection', value: 'inspection' },
];

export default function MaintenanceForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const preselectedCenterId = searchParams.get('centerId');

  const { user } = useAuth();
  const isEdit = !!id;

  // State management
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [vehicles, setVehicles] = useState([]);
  const [nearbyServiceCenters, setNearbyServiceCenters] = useState([]);
  const [userLocation, setUserLocation] = useState(null);
  const [fetchingCenters, setFetchingCenters] = useState(false);

  const [form, setForm] = useState({
    vehicle_id: '',
    service_type: '',
    custom_service_type: '',
    daily_usage_km: '',
    interval_miles: '',
    description: '',
    assigned_service_center: '',
  });

  const normalizedRole = String(user?.role || '').toUpperCase();
  const isServiceUser = ['SERVICE', 'SERVICE_CENTER', 'MECHANIC', 'ADMIN'].includes(normalizedRole);
  const isOwner = normalizedRole === 'OWNER';

  // ✅ FIX 2: Correctly handle preselected center from URL
  useEffect(() => {
    if (preselectedCenterId) {
      // 1. Set the selected center ID in the form immediately
      setForm(prev => ({ ...prev, assigned_service_center: preselectedCenterId }));
      
      // 2. Fetch the center details so it shows up correctly in the dropdown list
      serviceCentersAPI.getById(preselectedCenterId)
        .then((center) => {
          if (center) {
            setNearbyServiceCenters((prev) => {
              // Check if it's already in the nearby list
              const exists = prev.some(
                (c) => (c.id || c.service_center_id) === preselectedCenterId
              );
              // If not, add it so the dropdown can display its name
              if (!exists) {
                return [...prev, center];
              }
              return prev;
            });
          }
        })
        .catch((err) => console.warn('Could not fetch preselected center details'));
    }
  }, [preselectedCenterId]);

  // Load initial data
  useEffect(() => {
    const fetchInitialData = async () => {
      setLoading(true);
      try {
        // Load vehicles
        const vehiclesData = await vehiclesAPI.getAll();
        setVehicles(Array.isArray(vehiclesData) ? vehiclesData : vehiclesData.vehicles || []);

        // Load existing schedule if editing
        if (isEdit) {
          const schedule = await maintenanceAPI.getById(id);
          setForm({
            vehicle_id: schedule.vehicle_id || '',
            service_type: schedule.service_type || '',
            custom_service_type: '',
            daily_usage_km: schedule.daily_usage_km || '',
            interval_miles: schedule.interval_miles || '',
            description: schedule.description || '',
            assigned_service_center: schedule.assigned_to || '',
          });
        } else if (isOwner && navigator.geolocation) {
          // Get user location for nearby service centers
          navigator.geolocation.getCurrentPosition(
            (position) => {
              setUserLocation({
                lat: position.coords.latitude,
                lng: position.coords.longitude,
              });
              loadNearbyCenters(position.coords.latitude, position.coords.longitude);
            },
            (error) => {
              console.warn('Geolocation denied:', error);
            }
          );
        }
      } catch (err) {
        setError('Failed to load form data');
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchInitialData();
  }, [id, isEdit, isOwner]);

  const loadNearbyCenters = async (lat, lng) => {
    setFetchingCenters(true);
    try {
      const data = await serviceCentersAPI.getNearby({ lat, lng, km: 25 });
      setNearbyServiceCenters(Array.isArray(data) ? data : data.centers || []);
    } catch (err) {
      console.warn('Failed to load nearby service centers');
    } finally {
      setFetchingCenters(false);
    }
  };

  const handleInputChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setError('');
  };

  const handleServiceTypeSelect = (serviceValue) => {
    setForm((prev) => ({
      ...prev,
      service_type: serviceValue,
      custom_service_type: '',
    }));
  };

  const calculateIntervalDays = () => {
    const dailyKm = parseFloat(form.daily_usage_km) || 0;
    const intervalMiles = parseFloat(form.interval_miles) || 0;
    
    if (dailyKm > 0 && intervalMiles > 0) {
      return Math.max(30, Math.ceil(intervalMiles / dailyKm));
    }
    return 180; // Default 6 months
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    // Validation
    if (!form.vehicle_id) {
      setError('Please select a vehicle');
      return;
    }

    const selectedType = form.service_type === 'custom' 
      ? form.custom_service_type 
      : form.service_type;

    if (!selectedType) {
      setError('Please select or enter a service type');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        vehicle_id: form.vehicle_id,
        service_name: selectedType,
        service_type: selectedType.toLowerCase().replace(/\s+/g, '_'),
        description: form.description || null,
        daily_usage_km: parseFloat(form.daily_usage_km) || 0,
        interval_miles: parseFloat(form.interval_miles) || 0,
        interval_days: calculateIntervalDays(),
        assigned_to: form.assigned_service_center || null,
      };

      if (isEdit) {
        await maintenanceAPI.update(id, payload);
        setSuccess('Maintenance schedule updated successfully');
      } else {
        await maintenanceAPI.create(payload);
        setSuccess('Maintenance schedule created successfully');
      }

      setTimeout(() => {
        navigate('/dashboard/maintenance');
      }, 1000);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to save maintenance schedule');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading && !form.vehicle_id && isEdit) {
    return (
      <div className="maintenance-form-container">
        <div className="loading-state">
          <div className="loading-spinner"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="maintenance-form-container">
      <div className="form-header">
        <h1>{isEdit ? '✏️ Edit Maintenance Schedule' : '🔧 Create New Maintenance Schedule'}</h1>
        <p>Set up a maintenance reminder for your vehicle</p>
      </div>

      {error && <div className="error-message">{error}</div>}
      {success && <div className="success-message">✓ {success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <div className="form-section-title">📍 Select Vehicle</div>
          <div className="form-group">
            <label>Which vehicle do you want to maintain?</label>
            <select
              value={form.vehicle_id}
              onChange={(e) => handleInputChange('vehicle_id', e.target.value)}
              required
            >
              <option value="">-- Choose a vehicle --</option>
              {vehicles.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.make} {v.model} ({v.year}) - {v.license_plate || v.vin}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">🛠️ Select Service Type</div>
          <div className="form-group">
            <label>What type of service is needed?</label>
            <div className="service-type-selector">
              {COMMON_SERVICES.map((service) => (
                <button
                  key={service.value}
                  type="button"
                  className={`service-btn ${form.service_type === service.value ? 'selected' : ''}`}
                  onClick={() => handleServiceTypeSelect(service.value)}
                >
                  {service.label}
                </button>
              ))}
              <button
                type="button"
                className={`service-btn ${form.service_type === 'custom' ? 'selected' : ''}`}
                onClick={() => handleInputChange('service_type', 'custom')}
              >
                ✏️ Custom
              </button>
            </div>
          </div>

          {form.service_type === 'custom' && (
            <div className="form-group">
              <label>Enter custom service type</label>
              <input
                type="text"
                placeholder="e.g., Engine overhaul, Paint job"
                value={form.custom_service_type}
                onChange={(e) => handleInputChange('custom_service_type', e.target.value)}
                required
              />
            </div>
          )}
        </div>

        <div className="form-section">
          <div className="form-section-title">📅 Service Schedule</div>
          
          <div className="input-row">
            <div className="form-group">
              <label>Daily driving distance (km)</label>
              <input
                type="number"
                min="0"
                step="0.1"
                placeholder="e.g., 35"
                value={form.daily_usage_km}
                onChange={(e) => handleInputChange('daily_usage_km', e.target.value)}
              />
              <p className="help-text">Average km you drive per day</p>
            </div>

            <div className="form-group">
              <label>Service interval (km)</label>
              <input
                type="number"
                min="0"
                step="100"
                placeholder="e.g., 5000"
                value={form.interval_miles}
                onChange={(e) => handleInputChange('interval_miles', e.target.value)}
              />
              <p className="help-text">km between services</p>
            </div>
          </div>

          <div className="form-group">
            <div className="service-center-info success">
              <strong>⏰ Service will be due in approximately:</strong> {calculateIntervalDays()} days
            </div>
          </div>
        </div>

        <div className="form-section">
          <div className="form-section-title">📝 Additional Details</div>
          <div className="form-group">
            <label>Notes or special instructions</label>
            <textarea
              placeholder="e.g., Check for unusual noises, inspect suspension..."
              value={form.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
            />
          </div>
        </div>

        {!isServiceUser && (
          <div className="form-section">
            <div className="form-section-title">🏢 Service Center</div>
            
            {/* ✅ FIX 3: Show dropdown if we have user location OR if a center was preselected from the map */}
            {(userLocation || preselectedCenterId) && (
              <div className="form-group">
                <label>Nearby service centers</label>
                {fetchingCenters ? (
                  <div style={{ textAlign: 'center', padding: '1rem', color: 'var(--text-secondary)' }}>
                    Finding nearby centers...
                  </div>
                ) : nearbyServiceCenters.length > 0 ? (
                  <select
                    value={form.assigned_service_center}
                    onChange={(e) => handleInputChange('assigned_service_center', e.target.value)}
                  >
                    <option value="">-- Don't assign yet --</option>
                    {nearbyServiceCenters.map((center) => (
                      <option key={center.id || center.service_center_id} value={center.id || center.service_center_id}>
                        {center.name} ({center.city || 'Unknown'}) 
                        {/* ✅ FIX 4: Safely handle missing distance_km so it doesn't say "- undefined km away" */}
                        {center.distance_km ? ` - ${center.distance_km.toFixed(1)} km away` : ''}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="service-center-info error">
                    No service centers found nearby. You can assign one later.
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        <div className="form-actions">
          <button
            type="submit"
            className="btn-primary"
            disabled={loading}
          >
            {loading ? 'Saving...' : isEdit ? 'Update Schedule' : 'Create Schedule'}
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => navigate(-1)}
            disabled={loading}
          >
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}