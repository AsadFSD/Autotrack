import React, { useEffect, useState, Suspense } from 'react';
import { serviceCentersAPI } from '../serviceCentersAPI';
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';
import Button from '../../../components/common/Button';
import '../styles/ServiceCenterSettings.css';

// ✅ FIX 1: Lazy load MapView so the Suspense fallback actually works
const MapView = React.lazy(() => import('../components/MapView'));

const ServiceCenterSettings = () => {
  const [center, setCenter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    address: '',
    city: '',
    phone: '',
    latitude: '',
    longitude: ''
  });

  useEffect(() => {
    loadServiceCenter();
  }, []);

  const loadServiceCenter = async () => {
    setLoading(true);
    try {
      const data = await serviceCentersAPI.getMine();
      if (data) {
        setCenter(data);
        setFormData({
          name: data.name || '',
          address: data.address || '',
          city: data.city || '',
          phone: data.phone || '',
          // ✅ FIX 2: Keep as String to prevent input cursor jumping/decimal loss
          latitude: data.latitude == null || data.latitude === '' ? '' : String(data.latitude),
          longitude: data.longitude == null || data.longitude === '' ? '' : String(data.longitude)
        });
      }
    } catch (err) {
      setMessage('Failed to load service center details');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    // ✅ FIX 3: Just update the string value directly. No Number() conversion here!
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      // ✅ FIX 4: Convert to Number ONLY when saving/validating
      const latitudeValue = formData.latitude === '' ? null : Number(formData.latitude);
      const longitudeValue = formData.longitude === '' ? null : Number(formData.longitude);

      if (formData.latitude !== '' && !Number.isFinite(latitudeValue)) {
        setMessage('Latitude must be a valid number');
        return; // finally block will handle setSaving(false)
      }
      if (formData.longitude !== '' && !Number.isFinite(longitudeValue)) {
        setMessage('Longitude must be a valid number');
        return; // finally block will handle setSaving(false)
      }

      const updated = await serviceCentersAPI.updateMine({
        ...formData,
        latitude: latitudeValue,
        longitude: longitudeValue,
      });
      
      setCenter(updated);
      setMessage('Service center details updated successfully');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      const latitudeValue = formData.latitude === '' ? null : Number(formData.latitude);
      const longitudeValue = formData.longitude === '' ? null : Number(formData.longitude);

      const created = await serviceCentersAPI.createMine({
        ...formData,
        latitude: latitudeValue,
        longitude: longitudeValue,
      });
      
      setCenter(created);
      setMessage('Workshop registered successfully! Your operations hub is now active.');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to register workshop');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <Loader fullScreen />;

  if (!center) {
    return (
      <div className="service-center-settings max-w-3xl mx-auto p-4 animate-fade-up">
        <div className="page-header mb-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Register Workshop Profile</h1>
            <p className="text-slate-500 text-sm">Activate your service center to accept customer bookings and log verified service invoices.</p>
          </div>
        </div>

        {message && (
          <div className="p-4 mb-4 rounded-xl text-sm font-medium bg-blue-50 text-blue-800 border border-blue-200">
            {message}
          </div>
        )}

        <Card className="dashboard-card">
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Workshop / Business Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleInputChange}
                required
                placeholder="e.g. Apex Auto Care & Performance"
                className="input-field w-full"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">City *</label>
                <select
                  name="city"
                  value={formData.city}
                  onChange={handleInputChange}
                  required
                  className="input-field w-full"
                >
                  <option value="">Select City</option>
                  <option value="Multan">Multan</option>
                  <option value="Islamabad">Islamabad</option>
                  <option value="Rawalpindi">Rawalpindi</option>
                  <option value="Lahore">Lahore</option>
                  <option value="Karachi">Karachi</option>
                  <option value="Faisalabad">Faisalabad</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Contact Phone Number *</label>
                <input
                  type="text"
                  name="phone"
                  value={formData.phone}
                  onChange={handleInputChange}
                  required
                  placeholder="e.g. +92 300 1234567"
                  className="input-field w-full"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Full Street Address *</label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                required
                placeholder="e.g. Plot 42, Industrial Estate Road, Sector I-9"
                className="input-field w-full"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Latitude (Optional)</label>
                <input
                  type="text"
                  name="latitude"
                  value={formData.latitude}
                  onChange={handleInputChange}
                  placeholder="e.g. 33.6844"
                  className="input-field w-full"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Longitude (Optional)</label>
                <input
                  type="text"
                  name="longitude"
                  value={formData.longitude}
                  onChange={handleInputChange}
                  placeholder="e.g. 73.0479"
                  className="input-field w-full"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <Button type="submit" variant="primary" disabled={saving}>
                {saving ? 'Registering...' : '🚀 Register & Activate Workshop'}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    );
  }

  // Parse to numbers just for the MapView and Coordinate display
  const latNum = Number(formData.latitude);
  const lngNum = Number(formData.longitude);
  const hasValidCoords = Number.isFinite(latNum) && Number.isFinite(lngNum);

  return (
    <div className="service-center-settings">
      <div className="page-header">
        <div>
          <h1>Service Center Settings</h1>
          <p className="help-text">Manage your service center profile and location</p>
        </div>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ background: 'rgba(245,158,11,0.16)', color: '#b45309', padding: '0.45rem 0.7rem', borderRadius: 999, fontWeight: 600 }}>
            ⭐ {(Number(center.rating) || 0).toFixed(1)} avg rating
          </span>
          <span style={{ background: 'rgba(59,130,246,0.12)', color: 'var(--primary)', padding: '0.45rem 0.7rem', borderRadius: 999, fontWeight: 600 }}>
            {center.total_reviews || 0} reviews
          </span>
        </div>
      </div>

      <div className="settings-grid">
        <Card className="map-card">
          <h3>📍 Service Center Location</h3>
          {hasValidCoords ? (
            <Suspense fallback={<div style={{ height: '420px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>Loading map...</div>}>
              <MapView
                centers={[
                  {
                    id: center.id,
                    name: center.name,
                    city: center.city,
                    latitude: latNum,
                    longitude: lngNum,
                    rating: center.rating || 0,
                    total_reviews: center.total_reviews || 0
                  }
                ]}
                userLat={latNum}
                userLng={lngNum}
                selectedId={center.id}
              />
            </Suspense>
          ) : (
            <div style={{ height: '420px', display: 'flex', alignItems: 'center', justifyContent: 'center', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
              <p>Please set valid latitude and longitude coordinates</p>
            </div>
          )}
          <p className="map-coordinates">
            Coordinates: {hasValidCoords
              ? `${latNum.toFixed(4)}, ${lngNum.toFixed(4)}`
              : 'Not set'}
          </p>
        </Card>

        <Card className="details-card">
          <h3>📝 Service Center Details</h3>
          <form onSubmit={handleSave}>
            <div className="form-group">
              <label>Service Center Name *</label>
              <input type="text" name="name" value={formData.name} onChange={handleInputChange} placeholder="e.g., Prime Auto Garage" required />
            </div>

            <div className="form-group">
              <label>Address</label>
              <input type="text" name="address" value={formData.address} onChange={handleInputChange} placeholder="Full address" />
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>City</label>
                <input type="text" name="city" value={formData.city} onChange={handleInputChange} placeholder="e.g., Lahore" />
              </div>
              <div className="form-group">
                <label>Phone</label>
                <input type="tel" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="+92 300 1234567" />
              </div>
            </div>

            <div className="form-row">
              <div className="form-group">
                <label>Latitude *</label>
                <input type="number" name="latitude" value={formData.latitude} onChange={handleInputChange} step="0.0001" required placeholder="e.g., 31.5204" />
              </div>
              <div className="form-group">
                <label>Longitude *</label>
                <input type="number" name="longitude" value={formData.longitude} onChange={handleInputChange} step="0.0001" required placeholder="e.g., 74.3587" />
              </div>
            </div>

            {message && (
              <div className={`message ${message.includes('Failed') || message.includes('must be') ? 'error' : 'success'}`}>
                {message}
              </div>
            )}

            <div className="form-actions">
              <Button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </Button>
              <Button type="button" variant="secondary" onClick={loadServiceCenter}>
                Reset
              </Button>
            </div>
          </form>

          <div className="info-box">
            <strong>💡 Tip:</strong> To find your exact coordinates, use <a href="https://www.google.com/maps" target="_blank" rel="noopener noreferrer">Google Maps</a> - right-click your location and copy the coordinates.
          </div>
        </Card>
      </div>
    </div>
  );
};

export default ServiceCenterSettings;