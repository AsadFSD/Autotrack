import React, { useEffect, useState } from 'react';
import './Profile.css';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import axiosInstance from '../../../services/axiosInstance';
import { authAPI } from '../authAPI';
import { loginSuccess } from '../authSlice';
import { useAuth } from '../../../hooks/useAuth';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import MapModal from '../../servicecenters/components/MapModal';
import { getFullName } from '../../../utils/nameUtils';

export default function Profile() {
  const { user } = useAuth();
  const normalizedRole = String(user?.role || '').toUpperCase();
  const [profile, setProfile] = useState(user || null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [editingUserId, setEditingUserId] = useState(null);
  const [editingUserFirstName, setEditingUserFirstName] = useState('');
  const [editingUserLastName, setEditingUserLastName] = useState('');

  const [serviceCenter, setServiceCenter] = useState(null);
  const [centerLoading, setCenterLoading] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [centerFormData, setCenterFormData] = useState({
    name: '',
    address: '',
    city: '',
    phone: '',
    latitude: '',
    longitude: '',
    opening_time: '08:00',
    closing_time: '18:00',
    is_open: true,
  });

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const res = await authAPI.getProfile();
        if (!mounted) return;
        setProfile(res.user);
      } catch {
        navigate('/login');
      } finally {
        setLoading(false);
      }
    }

    if (!user) {
      load();
    }

    return () => {
      mounted = false;
    };
  }, [navigate, user]);

  useEffect(() => {
    let mounted = true;
    async function loadUsers() {
      setUsersLoading(true);
      try {
        const r = await axiosInstance.get('/users');
        if (!mounted) return;
        setUsers(r.data.users || []);
      } catch {
        // ignore
      } finally {
        setUsersLoading(false);
      }
    }

    if (user && user.role === 'ADMIN') {
      loadUsers();
    }

    return () => {
      mounted = false;
    };
  }, [user]);

  useEffect(() => {
    let mounted = true;
    async function loadServiceCenter() {
      setCenterLoading(true);
      try {
        const data = await serviceCentersAPI.getMine();
        if (!mounted) return;
        if (data) {
          setServiceCenter(data);
          const parsedLatitude = data.latitude === null || data.latitude === undefined || data.latitude === ''
            ? ''
            : Number(data.latitude);
          const parsedLongitude = data.longitude === null || data.longitude === undefined || data.longitude === ''
            ? ''
            : Number(data.longitude);
          setCenterFormData({
            name: data.name || '',
            address: data.address || '',
            city: data.city || '',
            phone: data.phone || '',
            latitude: Number.isFinite(parsedLatitude) ? parsedLatitude : '',
            longitude: Number.isFinite(parsedLongitude) ? parsedLongitude : '',
            opening_time: data.opening_time ? data.opening_time.substring(0, 5) : '08:00',
            closing_time: data.closing_time ? data.closing_time.substring(0, 5) : '18:00',
            is_open: data.is_open !== false,
          });
        }
      } catch {
        // Service center might not exist yet
      } finally {
        setCenterLoading(false);
      }
    }

    if (user && ['SERVICE_CENTER', 'SERVICE', 'ADMIN'].includes(normalizedRole)) {
      loadServiceCenter();
    }

    return () => {
      mounted = false;
    };
  }, [user, normalizedRole]);

  if (!profile) {
    return <div className="card">Loading profile...</div>;
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setLoading(true);
    setMessage('');

    try {
      const r = await axiosInstance.put('/users/me', {
        first_name: profile.first_name,
        last_name: profile.last_name,
      });
      const updated = r.data.user || r.data;
      dispatch(loginSuccess({ user: updated }));
      setProfile(updated);
      setMessage('Profile updated');
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to save profile');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete this user? This will disable the account.')) return;
    try {
      await axiosInstance.delete(`/users/${id}`);
      setUsers((s) => s.filter((u) => u.id !== id));
      setMessage('User deleted');
    } catch {
      setMessage('Failed to delete user');
    }
  };

  const handleCenterInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCenterFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox'
        ? checked
        : (name === 'latitude' || name === 'longitude')
          ? value === ''
            ? ''
            : Number(value)
          : value,
    }));
  };

  const handleCenterSave = async (e) => {
    e.preventDefault();
    setCenterLoading(true);
    setMessage('');

    try {
      const latitudeValue = centerFormData.latitude === '' ? null : Number(centerFormData.latitude);
      const longitudeValue = centerFormData.longitude === '' ? null : Number(centerFormData.longitude);
      if (centerFormData.latitude !== '' && !Number.isFinite(latitudeValue)) {
        setMessage('Latitude must be a valid number');
        setCenterLoading(false);
        return;
      }
      if (centerFormData.longitude !== '' && !Number.isFinite(longitudeValue)) {
        setMessage('Longitude must be a valid number');
        setCenterLoading(false);
        return;
      }
      const dataToSend = {
        ...centerFormData,
        latitude: latitudeValue,
        longitude: longitudeValue,
        opening_time: centerFormData.opening_time + ':00',
        closing_time: centerFormData.closing_time + ':00',
      };
      const updated = serviceCenter
        ? await serviceCentersAPI.updateMine(dataToSend)
        : await serviceCentersAPI.createMine(dataToSend);
      setServiceCenter(updated);
      setMessage('Service center details updated successfully');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setMessage(err.response?.data?.message || 'Failed to save service center');
    } finally {
      setCenterLoading(false);
    }
  };

  const handleGetLocation = () => {
    setGeoLoading(true);
    setMessage('');

    if (!navigator.geolocation) {
      setMessage('❌ Geolocation is not supported by your browser');
      setGeoLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setCenterFormData((prev) => ({
          ...prev,
          latitude: parseFloat(latitude.toFixed(4)),
          longitude: parseFloat(longitude.toFixed(4)),
        }));
        setMessage(`✅ Location detected: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
        setTimeout(() => setMessage(''), 4000);
        setGeoLoading(false);
      },
      (error) => {
        let errorMsg = '❌ Unable to get location';
        if (error.code === error.PERMISSION_DENIED) {
          errorMsg = '❌ Permission denied. Please enable location access in your browser settings';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMsg = '❌ Location information is unavailable';
        } else if (error.code === error.TIMEOUT) {
          errorMsg = '❌ Request timed out';
        }
        setMessage(errorMsg);
        setGeoLoading(false);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  };

  return (
    <div className="card profile-card">
      <h2>My Profile</h2>
      <form onSubmit={handleSave}>
        <div className="form-row">
          <label>First Name</label>
          <input value={profile.first_name || ''} onChange={(e) => setProfile({ ...profile, first_name: e.target.value })} />
        </div>
        <div className="form-row">
          <label>Last Name</label>
          <input value={profile.last_name || ''} onChange={(e) => setProfile({ ...profile, last_name: e.target.value })} />
        </div>
        <div className="form-row">
          <label>Email</label>
          <input value={profile.email || ''} readOnly />
        </div>
        <div className="form-row">
          <label>Role</label>
          <input value={profile.role || ''} readOnly />
        </div>
        <div className="form-actions">
          <button type="submit" disabled={loading}>Save</button>
          <button type="button" onClick={() => navigate('/')}>Cancel</button>
        </div>
        {message && <div className="muted">{message}</div>}
      </form>

      {user && ['SERVICE_CENTER', 'SERVICE', 'ADMIN'].includes(normalizedRole) && (
        <div style={{ marginTop: '2rem', paddingTop: '2rem', borderTop: '1px solid var(--bg-secondary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
            <h3>My Service Center</h3>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontWeight: '500' }}>
                <input
                  type="checkbox"
                  name="is_open"
                  checked={centerFormData.is_open}
                  onChange={handleCenterInputChange}
                  style={{ cursor: 'pointer', width: '18px', height: '18px' }}
                />
                <span style={{ padding: '4px 12px', borderRadius: '20px', fontSize: '0.85rem', fontWeight: '600', background: centerFormData.is_open ? 'var(--success)' : 'var(--danger)', color: 'white' }}>
                  {centerFormData.is_open ? '🟢 Open' : '🔴 Closed'}
                </span>
              </label>
            </div>
          </div>

          {centerLoading ? (
            <div style={{ padding: '20px', color: 'var(--text-secondary)' }}>Loading service center details...</div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '20px', alignItems: 'start' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <form onSubmit={handleCenterSave} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <div className="form-row">
                    <label>Center Name</label>
                    <input type="text" name="name" value={centerFormData.name} onChange={handleCenterInputChange} placeholder="Enter center name" />
                  </div>
                  <div className="form-row">
                    <label>Phone</label>
                    <input type="tel" name="phone" value={centerFormData.phone} onChange={handleCenterInputChange} placeholder="Contact number" />
                  </div>
                  <div className="form-row">
                    <label>Address</label>
                    <input type="text" name="address" value={centerFormData.address} onChange={handleCenterInputChange} placeholder="Street address" />
                  </div>
                  <div className="form-row">
                    <label>City</label>
                    <input type="text" name="city" value={centerFormData.city} onChange={handleCenterInputChange} placeholder="City name" />
                  </div>
                  <div style={{ padding: '12px', background: 'var(--bg-secondary)', borderRadius: '8px', borderLeft: '3px solid var(--accent)' }}>
                    <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: '600', marginBottom: '8px', color: 'var(--text-primary)' }}>Operating Hours</label>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                      <div className="form-row" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.8rem' }}>Opens</label>
                        <input type="time" name="opening_time" value={centerFormData.opening_time} onChange={handleCenterInputChange} />
                      </div>
                      <div className="form-row" style={{ marginBottom: 0 }}>
                        <label style={{ fontSize: '0.8rem' }}>Closes</label>
                        <input type="time" name="closing_time" value={centerFormData.closing_time} onChange={handleCenterInputChange} />
                      </div>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                    <div className="form-row">
                      <label>Latitude</label>
                      <input type="number" name="latitude" value={centerFormData.latitude} onChange={handleCenterInputChange} placeholder="0.0000" step="0.0001" />
                    </div>
                    <div className="form-row">
                      <label>Longitude</label>
                      <input type="number" name="longitude" value={centerFormData.longitude} onChange={handleCenterInputChange} placeholder="0.0000" step="0.0001" />
                    </div>
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                    💡 Tip: use the <strong>📍 Get My Location</strong> button or open the map to pick the exact point.
                  </div>
                  <div className="form-actions" style={{ display: 'flex', gap: '10px' }}>
                    <button type="submit" disabled={centerLoading} style={{ background: 'var(--accent)', color: '#fff', padding: '10px 16px', borderRadius: '8px', border: 'none' }}>Save Center</button>
                    <button type="button" onClick={() => { setCenterFormData({ name: '', address: '', city: '', phone: '', latitude: '', longitude: '', opening_time: '08:00', closing_time: '18:00', is_open: true }); setServiceCenter(null); }} style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid var(--bg-secondary)' }}>Reset</button>
                  </div>
                </form>
              </div>
              <div style={{ minHeight: '300px', borderRadius: '8px', overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ padding: '30px 20px', background: 'var(--bg-secondary)', borderRadius: '8px', textAlign: 'center', border: '2px dashed var(--accent)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '16px' }}>
                  <div style={{ fontSize: '3rem' }}>📍</div>
                  <div style={{ color: 'var(--text-primary)', fontWeight: '500', fontSize: '1rem' }}>
                    {Number.isFinite(centerFormData.latitude) && Number.isFinite(centerFormData.longitude)
                      ? `${centerFormData.latitude.toFixed(4)}, ${centerFormData.longitude.toFixed(4)}`
                      : 'No coordinates set yet'}
                  </div>
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={geoLoading}
                    style={{
                      padding: '12px 24px',
                      background: 'var(--accent)',
                      color: 'white',
                      border: 'none',
                      borderRadius: '8px',
                      cursor: geoLoading ? 'not-allowed' : 'pointer',
                      fontWeight: '600',
                      fontSize: '0.95rem',
                      transition: 'all 200ms ease',
                      opacity: geoLoading ? 0.7 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      justifyContent: 'center',
                      minWidth: '200px',
                    }}
                    onMouseEnter={(e) => {
                      if (!geoLoading) {
                        e.currentTarget.style.opacity = '0.9';
                      }
                    }}
                    onMouseLeave={(e) => {
                      if (!geoLoading) {
                        e.currentTarget.style.opacity = '1';
                      }
                    }}
                  >
                    {geoLoading ? '⏳ Getting location...' : '📍 Get My Location'}
                  </button>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Click to automatically detect your service center's location
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                  {Number.isFinite(centerFormData.latitude) && Number.isFinite(centerFormData.longitude) && (
                    <button
                      type="button"
                      onClick={() => setMapModalOpen(true)}
                      style={{
                        flex: 1,
                        padding: '10px 20px',
                        background: 'var(--accent)',
                        color: 'white',
                        border: 'none',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        fontWeight: '600',
                        fontSize: '0.95rem',
                        transition: 'all 200ms ease',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.opacity = '0.9';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.opacity = '1';
                      }}
                    >
                      🗺️ View on Map
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {user && user.role === 'ADMIN' && (
        <div style={{ marginTop: 24 }}>
          <h3>Manage users</h3>
          {usersLoading ? (
            <div>Loading users...</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {users.filter((u) => u.email !== profile.email).map((u) => (
                  <tr key={u.id}>
                    <td>
                      {editingUserId === u.id ? (
                        <div style={{ display: 'grid', gap: '8px' }}>
                          <input
                            value={editingUserFirstName}
                            onChange={(e) => setEditingUserFirstName(e.target.value)}
                            placeholder="First name"
                          />
                          <input
                            value={editingUserLastName}
                            onChange={(e) => setEditingUserLastName(e.target.value)}
                            placeholder="Last name"
                          />
                        </div>
                      ) : (
                        getFullName(u)
                      )}
                    </td>
                    <td>{u.email}</td>
                    <td>{u.role}</td>
                    <td>
                      {editingUserId === u.id ? (
                        <>
                          <button
                            onClick={async () => {
                              try {
                                const r = await axiosInstance.put(`/users/${u.id}`, {
                                  first_name: editingUserFirstName,
                                  last_name: editingUserLastName,
                                });
                                const updated = r.data.user || r.data;
                                setUsers((s) => s.map((x) => (x.id === updated.id ? updated : x)));
                                setEditingUserId(null);
                                setEditingUserFirstName('');
                                setEditingUserLastName('');
                                setMessage('User updated');
                              } catch {
                                setMessage('Failed to update user');
                              }
                            }}
                          >
                            Save
                          </button>
                          <button
                            onClick={() => {
                              setEditingUserId(null);
                              setEditingUserFirstName('');
                              setEditingUserLastName('');
                            }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => {
                              setEditingUserId(u.id);
                              setEditingUserFirstName(u.first_name || '');
                              setEditingUserLastName(u.last_name || '');
                            }}
                          >
                            Edit
                          </button>
                          {u.role !== 'ADMIN' && (
                            <button onClick={() => handleDeleteUser(u.id)}>Delete</button>
                          )}
                        </>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <MapModal
        isOpen={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        centerName={centerFormData.name || 'Service Center'}
        latitude={centerFormData.latitude}
        longitude={centerFormData.longitude}
      />
    </div>
  );
}
