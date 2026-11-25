import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { 
  Building2, 
  Phone, 
  MapPin, 
  User, 
  Mail, 
  Lock, 
  Eye, 
  EyeOff, 
  ArrowLeft, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Wrench, 
  Navigation, 
  Crosshair, 
  Sparkles, 
  Check, 
  X,
  Compass
} from 'lucide-react';
import { loginStart, loginSuccess, loginFailure } from '../../auth/authSlice';
import { authAPI } from '../../auth/authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import { getUserAccurateLocation, PAKISTAN_CITIES } from '../../../utils/distanceUtils';

const popularCities = ['Islamabad', 'Rawalpindi', 'Lahore', 'Karachi', 'Faisalabad', 'Peshawar', 'Multan', 'Quetta'];

const ServiceCenterSignup = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state) => state.auth);

  const [form, setForm] = useState({
    ownerName: '',
    centerName: '',
    email: '',
    phone: '',
    city: '',
    address: '',
    latitude: '',
    longitude: '',
    password: '',
    confirmPassword: '',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [geoStatus, setGeoStatus] = useState('idle'); 
  const [geoNotice, setGeoNotice] = useState('');
  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: '' }));
    }
  };

  const handleCitySelect = (cityName) => {
    setForm((prev) => {
      const cityData = PAKISTAN_CITIES[cityName];
      return {
        ...prev,
        city: cityName,
        latitude: prev.latitude || (cityData?.lat ? String(cityData.lat) : prev.latitude),
        longitude: prev.longitude || (cityData?.lng ? String(cityData.lng) : prev.longitude),
      };
    });
    if (errors.city) setErrors((prev) => ({ ...prev, city: '' }));
  };

  const pwHasLen = (form.password || '').length >= 8;
  const pwHasUpper = /[A-Z]/.test(form.password || '');
  const pwHasLower = /[a-z]/.test(form.password || '');
  const pwHasNum = /[0-9]/.test(form.password || '');
  const pwMatches = form.confirmPassword ? form.password === form.confirmPassword : false;

  const validate = () => {
    const errs = {};
    if (!form.centerName.trim()) errs.centerName = 'Workshop / Service Center name is required';
    if (!form.ownerName.trim()) errs.ownerName = 'Owner / Manager full name is required';
    if (!form.email || !/\S+@\S+\.\S+/.test(form.email)) errs.email = 'Valid business email is required';
    if (!form.phone.trim()) errs.phone = 'Contact phone number is required';
    if (!form.city.trim()) errs.city = 'Operating city is required';
    if (!form.address.trim()) errs.address = 'Physical workshop address is required';
    if (!form.password) errs.password = 'Password is required';
    else if (form.password.length < 8) errs.password = 'Password must be at least 8 characters';
    else if (!/[A-Z]/.test(form.password)) errs.password = 'Password must contain an uppercase letter';
    else if (!/[0-9]/.test(form.password)) errs.password = 'Password must contain at least one number';
    if (form.password !== form.confirmPassword) errs.confirmPassword = 'Passwords do not match';
    return errs;
  };

  const useMyLocation = async () => {
    setGeoStatus('locating');
    setGeoNotice('Detecting your workshop GPS location...');
    try {
      const pos = await getUserAccurateLocation({ forceFresh: true, requireReverse: true });
      const lat = pos.lat != null ? Number(pos.lat).toFixed(6) : '';
      const lng = pos.lng != null ? Number(pos.lng).toFixed(6) : '';
      
      setForm((prev) => ({
        ...prev,
        latitude: lat,
        longitude: lng,
        city: prev.city || pos.city || '',
        address: prev.address || pos.address || '',
      }));
      setGeoStatus('done');
      setGeoNotice(`GPS Coordinates pinned: ${lat}, ${lng}${pos.city ? ` (${pos.city})` : ''}`);
    } catch (err) {
      console.warn('Geolocation error:', err.message);
      setGeoStatus('denied');
      setGeoNotice('Could not retrieve GPS coordinates. You can type them manually or select your city.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const v = validate();
    if (Object.keys(v).length) {
      setErrors(v);
      return;
    }

    dispatch(loginStart());
    try {
      const payload = {
        name: form.ownerName.trim(),
        email: form.email.trim(),
        password: form.password,
        role: 'service_center',
        center_name: form.centerName.trim(),
        phone: form.phone.trim(),
        city: form.city.trim(),
        address: form.address.trim(),
        latitude: form.latitude ? parseFloat(form.latitude) : null,
        longitude: form.longitude ? parseFloat(form.longitude) : null,
      };

      const data = await authAPI.register(payload);
      if (data?.token) {
        dispatch(loginSuccess(data));
        navigate('/dashboard');
      } else {
        navigate('/login', { 
          replace: true, 
          state: { 
            emailConfirmedNotice: true, 
            email: form.email 
          } 
        });
      }
    } catch (err) {
      const errorMessage =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (err.code === 'ECONNABORTED' || err.message?.includes('timeout')
          ? 'Request timed out. Please ensure the backend server is running and try again.'
          : err.message === 'Network Error'
          ? 'Unable to connect to backend server. Please verify the backend is running.'
          : 'Registration failed. Please check your inputs and try again.');
      dispatch(loginFailure(errorMessage));
    }
  };

  return (
    <div className="sc-signup-page">
      <div className="sc-signup-card-container">
        <div className="login-header-section">
          <Link to="/" className="login-back-btn" title="Back to Homepage">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </Link>

          <div className="login-brand-badge">
            <div className="login-brand-icon">
              <Wrench className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="login-brand-name">AutoTrack</div>
              <div className="login-brand-tagline">Partner & Workshop Network</div>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl shadow-slate-900/5">
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 border border-blue-200 text-blue-700 text-xs font-semibold mb-3">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              <span>Workshop Partner Program</span>
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Register Service Center
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              Join AutoTrack's certified workshop network to receive customer appointments, roadside rescue orders, and digital work orders.
            </p>
          </div>

          <div className="p-3.5 bg-blue-50/70 border border-blue-100 rounded-2xl flex items-start gap-3 text-xs text-blue-900 mb-6">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <div>
              <span className="font-bold">Verified Workshop Onboarding:</span>
              <p className="text-blue-800 text-[11px] mt-0.5 leading-relaxed">
                Your workshop will appear in local driver searches and live roadside SOS emergency dispatch in your city.
              </p>
            </div>
          </div>

          {error && (
            <div className="auth-alert error mb-5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="space-y-4">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <Building2 className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Workshop Business Information
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Workshop / Center Name"
                  name="centerName"
                  placeholder="e.g. Apex Auto Mechanics"
                  value={form.centerName}
                  onChange={handleChange}
                  error={errors.centerName}
                  leftIcon={<Building2 className="w-4 h-4" />}
                  required
                />

                <Input
                  label="Business Phone / WhatsApp"
                  name="phone"
                  placeholder="e.g. 0300-1234567"
                  value={form.phone}
                  onChange={handleChange}
                  error={errors.phone}
                  leftIcon={<Phone className="w-4 h-4" />}
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Input
                  label="Operating City"
                  name="city"
                  placeholder="e.g. Islamabad, Lahore, Karachi"
                  value={form.city}
                  onChange={handleChange}
                  error={errors.city}
                  leftIcon={<MapPin className="w-4 h-4" />}
                  required
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-slate-400 font-medium">Quick select:</span>
                  {popularCities.map((cityName) => (
                    <button
                      key={cityName}
                      type="button"
                      onClick={() => handleCitySelect(cityName)}
                      className={`text-[10px] px-2 py-0.5 rounded-md border transition-all ${
                        form.city.toLowerCase() === cityName.toLowerCase()
                          ? 'bg-blue-600 text-white border-blue-600 font-semibold'
                          : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      {cityName}
                    </button>
                  ))}
                </div>
              </div>

              <Input
                label="Physical Workshop Street Address"
                name="address"
                placeholder="e.g. Plot 42, Main I-9 Sector, Industrial Area"
                value={form.address}
                onChange={handleChange}
                error={errors.address}
                leftIcon={<MapPin className="w-4 h-4" />}
                required
              />

              <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Crosshair className="w-3.5 h-3.5 text-blue-600" />
                      Workshop GPS Telemetry Coordinates
                    </span>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Accurate coordinates allow drivers to navigate to your workshop and enable radius calculations.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={useMyLocation}
                    disabled={geoStatus === 'locating'}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-blue-50 text-blue-700 hover:text-blue-800 border border-blue-200 text-xs font-semibold shadow-2xs transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Navigation className={`w-3.5 h-3.5 text-blue-600 ${geoStatus === 'locating' ? 'animate-spin' : ''}`} />
                    <span>{geoStatus === 'locating' ? 'Pinpointing...' : 'Pin Current GPS'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                      Latitude
                    </label>
                    <input
                      type="text"
                      name="latitude"
                      value={form.latitude}
                      onChange={handleChange}
                      placeholder="e.g. 33.6844"
                      className="w-full text-xs font-mono px-3 py-2 bg-white rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-semibold text-slate-600 uppercase tracking-wider block mb-1">
                      Longitude
                    </label>
                    <input
                      type="text"
                      name="longitude"
                      value={form.longitude}
                      onChange={handleChange}
                      placeholder="e.g. 73.0479"
                      className="w-full text-xs font-mono px-3 py-2 bg-white rounded-lg border border-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                  </div>
                </div>

                {geoNotice && (
                  <div className={`text-[11px] flex items-center gap-1.5 font-medium ${geoStatus === 'done' ? 'text-emerald-700' : 'text-slate-600'}`}>
                    {geoStatus === 'done' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> : <Compass className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    <span>{geoNotice}</span>
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-4 pt-2">
              <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
                <User className="w-4 h-4 text-blue-600" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Manager / Owner Account Details
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Owner / Manager Full Name"
                  name="ownerName"
                  placeholder="e.g. Tariq Mehmood"
                  value={form.ownerName}
                  onChange={handleChange}
                  error={errors.ownerName}
                  leftIcon={<User className="w-4 h-4" />}
                  required
                />

                <Input
                  label="Official Email Address"
                  type="email"
                  name="email"
                  placeholder="owner@workshop.com"
                  value={form.email}
                  onChange={handleChange}
                  error={errors.email}
                  leftIcon={<Mail className="w-4 h-4" />}
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Create secure password"
                  value={form.password}
                  onChange={handleChange}
                  error={errors.password}
                  leftIcon={<Lock className="w-4 h-4" />}
                  rightAction={
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                      aria-label="Toggle password visibility"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  }
                  required
                />

                <Input
                  label="Confirm Password"
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Re-enter password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  error={errors.confirmPassword}
                  leftIcon={<Lock className="w-4 h-4" />}
                  rightAction={
                    <div className="flex items-center gap-1">
                      {form.confirmPassword && (
                        <span className={pwMatches ? 'text-emerald-600' : 'text-rose-500'}>
                          {pwMatches ? <CheckCircle2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                        className="p-1 text-slate-400 hover:text-slate-600 transition-colors"
                        aria-label="Toggle confirm password visibility"
                      >
                        {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  }
                  required
                />
              </div>

              {form.password && (
                <div className="password-checklist">
                  <div className="checklist-title">Password Strength Requirements:</div>
                  <div className="checklist-grid">
                    <div className={`checklist-item ${pwHasLen ? 'met' : ''}`}>
                      {pwHasLen ? <Check className="w-3.5 h-3.5" /> : <span className="dot" />}
                      <span>8+ characters</span>
                    </div>
                    <div className={`checklist-item ${pwHasUpper ? 'met' : ''}`}>
                      {pwHasUpper ? <Check className="w-3.5 h-3.5" /> : <span className="dot" />}
                      <span>Uppercase letter</span>
                    </div>
                    <div className={`checklist-item ${pwHasLower ? 'met' : ''}`}>
                      {pwHasLower ? <Check className="w-3.5 h-3.5" /> : <span className="dot" />}
                      <span>Lowercase letter</span>
                    </div>
                    <div className={`checklist-item ${pwHasNum ? 'met' : ''}`}>
                      {pwHasNum ? <Check className="w-3.5 h-3.5" /> : <span className="dot" />}
                      <span>At least 1 number</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                disabled={isLoading}
                className="w-full py-3 text-sm font-bold rounded-xl shadow-md shadow-blue-600/25 cursor-pointer"
              >
                {isLoading ? 'Creating Partner Account...' : 'Apply as Verified Service Center'}
              </Button>
            </div>
          </form>

          <div className="mt-6 pt-5 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
            <div>
              <span>Already registered as a workshop? </span>
              <Link to="/login" className="text-blue-600 font-semibold hover:underline">
                Sign in to Dashboard →
              </Link>
            </div>
            <div>
              <span>Vehicle owner? </span>
              <Link to="/register" className="text-blue-600 font-semibold hover:underline">
                Register Personal Car →
              </Link>
            </div>
          </div>
        </div>

        <div className="login-security-notice">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Official Workshop Partner Agreement • Protected by AutoTrack Security</span>
        </div>
      </div>
    </div>
  );
};

export default ServiceCenterSignup;
