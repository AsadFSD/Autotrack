import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { loginStart, loginSuccess, loginFailure } from '../../auth/authSlice';
import { authAPI } from '../../auth/authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import './ServiceCenterSignup.css';

const ServiceCenterSignup = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    ownerName: '',
    email: '',
    password: '',
    confirmPassword: '',
    centerName: '',
    phone: '',
    city: '',
    address: '',
    latitude: null,
    longitude: null,
  });
  const [geoStatus, setGeoStatus] = useState('idle');
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    if (errors[e.target.name]) setErrors({ ...errors, [e.target.name]: '' });
  };

  const validate = () => {
    const errs = {};
    if (!form.ownerName.trim()) errs.ownerName = 'Owner name is required';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Valid email required';
    if (!form.password || form.password.length < 8) errs.password = 'Password must be at least 8 characters';
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    if (!form.centerName.trim()) errs.centerName = 'Center name is required';
    return errs;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate();
    if (Object.keys(v).length) { setErrors(v); return; }

    dispatch(loginStart());
    try {
      const payload = {
        name: form.ownerName,
        email: form.email,
        password: form.password,
        role: 'service_center',
        center_name: form.centerName,
        phone: form.phone,
        city: form.city,
        address: form.address,
        latitude: form.latitude,
        longitude: form.longitude,
      };
      const data = await authAPI.register(payload);
      dispatch(loginSuccess({ user: data.user }));
      // Navigate to a simple pending page or dashboard root
      navigate('/dashboard');
    } catch (err) {
      dispatch(loginFailure(err.response?.data?.message || 'Registration failed'));
    }
  };

  const reverseGeocode = async (lat, lng) => {
    try {
      const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}`;
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json', 'User-Agent': 'autotrack-app/1.0 (you@example.com)'}
      });
      if (!res.ok) return null;
      const json = await res.json();
      return json;
    } catch (err) {
      return null;
    }
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('unsupported');
      return;
    }
    setGeoStatus('locating');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      setForm(prev => ({ ...prev, latitude: lat, longitude: lng }));
      setGeoStatus('reverse');
      const geo = await reverseGeocode(lat, lng);
      if (geo) {
        // Try to pick a sensible display address and city
        const addrParts = [];
        if (geo.address.road) addrParts.push(geo.address.road);
        if (geo.address.house_number) addrParts.push(geo.address.house_number);
        if (geo.address.suburb) addrParts.push(geo.address.suburb);
        if (geo.address.city) setForm(prev => ({ ...prev, city: geo.address.city }));
        else if (geo.address.town) setForm(prev => ({ ...prev, city: geo.address.town }));
        else if (geo.address.village) setForm(prev => ({ ...prev, city: geo.address.village }));
        const display = geo.display_name || addrParts.join(', ');
        if (display) setForm(prev => ({ ...prev, address: display }));
      }
      setGeoStatus('done');
    }, (err) => {
      setGeoStatus('denied');
    }, { enableHighAccuracy: true, timeout: 10000 });
  };

  return (
    <div className="sc-signup-page">
      <div className="sc-signup-card card">
        <h2>Service Center Signup</h2>
        <p>Create an account to apply as a verified service center. Your application will be reviewed by admins.</p>
        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: '0.75rem' }}>
          <Input label="Owner Full Name" name="ownerName" value={form.ownerName} onChange={handleChange} error={errors.ownerName} required />
          <Input label="Center Name" name="centerName" value={form.centerName} onChange={handleChange} error={errors.centerName} required />
          <Input label="Email" type="email" name="email" value={form.email} onChange={handleChange} error={errors.email} required />
          <Input label="Phone" name="phone" value={form.phone} onChange={handleChange} />
          <Input label="City" name="city" value={form.city} onChange={handleChange} />
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            <div style={{ flex: 1 }}>
              <Input label="Address" name="address" value={form.address} onChange={handleChange} />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
              <button type="button" className="btn geo-btn" onClick={useMyLocation}>Use my location</button>
              <small style={{ fontSize: '0.75rem', color: '#666' }}>
                {geoStatus === 'idle' && 'Optional'}
                {geoStatus === 'locating' && 'Locating...'}
                {geoStatus === 'reverse' && 'Fetching address...'}
                {geoStatus === 'done' && 'Location filled'}
                {geoStatus === 'denied' && 'Location denied'}
                {geoStatus === 'unsupported' && 'Geolocation not supported'}
              </small>
            </div>
          </div>
          <Input label="Password" type="password" name="password" value={form.password} onChange={handleChange} error={errors.password} required />
          <Input label="Confirm Password" type="password" name="confirmPassword" value={form.confirmPassword} onChange={handleChange} error={errors.confirmPassword} required />
          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
            <Button type="submit" variant="primary">Apply as Partner</Button>
            <Button type="button" variant="secondary" onClick={() => navigate('/')}>Cancel</Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ServiceCenterSignup;
