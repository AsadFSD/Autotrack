import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import {
  User,
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ArrowRight,
  ShieldCheck,
  Check,
  X,
  AlertCircle,
  Car,
  Wrench,
  CheckCircle2
} from 'lucide-react';
import { loginStart, loginSuccess, loginFailure } from '../authSlice';
import { authAPI } from '../authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';

const Register = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { isLoading, error } = useSelector((state) => state.auth);

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
    role: 'owner',
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (validationErrors[e.target.name]) {
      setValidationErrors({ ...validationErrors, [e.target.name]: '' });
    }
  };

  const handleRoleSelect = (role) => {
    if (role === 'service_center') {
      navigate('/service-center/signup');
      return;
    }
    setFormData({ ...formData, role: 'owner' });
  };

  const pwHasLen = (formData.password || '').length >= 8;
  const pwHasUpper = /[A-Z]/.test(formData.password || '');
  const pwHasLower = /[a-z]/.test(formData.password || '');
  const pwHasNum = /[0-9]/.test(formData.password || '');
  const pwMatches = formData.confirmPassword ? formData.password === formData.confirmPassword : false;

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Full name is required';
    if (!formData.email.trim()) errors.email = 'Email address is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errors.email = 'Please enter a valid email address';
    if (!formData.password) errors.password = 'Password is required';
    else if (formData.password.length < 8) errors.password = 'Password must be at least 8 characters';
    else if (!/[A-Z]/.test(formData.password)) errors.password = 'Password must contain at least one uppercase letter';
    else if (!/[a-z]/.test(formData.password)) errors.password = 'Password must contain at least one lowercase letter';
    else if (!/[0-9]/.test(formData.password)) errors.password = 'Password must contain at least one number';
    if (formData.password !== formData.confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errors = validateForm();
    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      return;
    }

    dispatch(loginStart());
    try {
      const userData = { ...formData };
      delete userData.confirmPassword;
      const data = await authAPI.register(userData);
      if (data?.token) {
        dispatch(loginSuccess(data));
        navigate('/');
      } else {
        navigate('/login', { replace: true, state: { emailConfirmedNotice: true, email: formData.email } });
      }
    } catch (err) {
      const errorMessage =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (err.code === 'ECONNABORTED' || err.message?.includes('timeout')
          ? 'Request timed out. Please ensure the backend server is running and try again.'
          : err.message === 'Network Error'
            ? 'Unable to connect to backend server. Please verify the backend is running.'
            : 'Registration failed. Please try again.');
      dispatch(loginFailure(errorMessage));
    }
  };

  return (
    <div className="register-page">
      <div className="register-card-container">
        <div className="register-header-section">
          <Link to="/" className="register-back-btn" title="Back to Homepage">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </Link>

          <div className="register-brand-badge">
            <div className="register-brand-icon">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="register-brand-name">AutoTrack</div>
              <div className="register-brand-tagline">Vehicle Care & Service Tracker</div>
            </div>
          </div>
        </div>

        <div className="register-card">
          <div className="register-title-group">
            <h1>Create an Account</h1>
            <p>Join thousands of drivers and workshops managing vehicles seamlessly</p>
          </div>

          {error && (
            <div className="auth-alert error">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="role-selector-container">
            <label className="role-selector-label">I am registering as a:</label>
            <div className="role-selector-grid">
              <button
                type="button"
                onClick={() => handleRoleSelect('owner')}
                className={`role-option-btn ${formData.role === 'owner' ? 'active' : ''}`}
              >
                <Car className="w-4 h-4 text-blue-600" />
                <div className="text-left">
                  <div className="font-semibold text-xs leading-tight">Vehicle Owner</div>
                  <div className="text-[10px] text-slate-500 font-normal">Personal / Fleet car</div>
                </div>
              </button>
              <button
                type="button"
                onClick={() => navigate('/service-center/signup')}
                className="role-option-btn group hover:border-blue-400 hover:bg-blue-50/60"
                title="Go to dedicated Service Center & Workshop registration"
              >
                <Wrench className="w-4 h-4 text-blue-600 shrink-0" />
                <div className="text-left flex-1 min-w-0">
                  <div className="font-semibold text-xs leading-tight text-slate-800 flex items-center justify-between">
                    <span>Service Center</span>
                    <ArrowRight className="w-3 h-3 text-blue-600 opacity-70 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all" />
                  </div>
                  <div className="text-[10px] text-slate-500 font-normal">Workshop portal →</div>
                </div>
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="auth-main-form">
            <Input
              label="Full Name"
              name="name"
              placeholder="Full Name"
              value={formData.name}
              onChange={handleChange}
              error={validationErrors.name}
              leftIcon={<User className="w-4 h-4" />}
              required
              autoComplete="name"
            />

            <Input
              label="Email Address"
              type="email"
              name="email"
              placeholder="Enter email"
              value={formData.email}
              onChange={handleChange}
              error={validationErrors.email}
              leftIcon={<Mail className="w-4 h-4" />}
              required
              autoComplete="email"
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Create a strong password"
              value={formData.password}
              onChange={handleChange}
              error={validationErrors.password}
              leftIcon={<Lock className="w-4 h-4" />}
              rightAction={
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="p-1 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              }
              required
              autoComplete="new-password"
            />

            {formData.password && (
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

            <Input
              label="Confirm Password"
              type={showConfirmPassword ? 'text' : 'password'}
              name="confirmPassword"
              placeholder="Re-enter your password"
              value={formData.confirmPassword}
              onChange={handleChange}
              error={validationErrors.confirmPassword}
              leftIcon={<Lock className="w-4 h-4" />}
              rightAction={
                <div className="flex items-center gap-1">
                  {formData.confirmPassword && (
                    <span className={pwMatches ? 'text-emerald-600' : 'text-rose-500'}>
                      {pwMatches ? <CheckCircle2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="p-1 text-slate-400 hover:text-slate-600 focus:outline-none transition-colors"
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  >
                    {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              }
              required
              autoComplete="new-password"
            />

            <Button
              type="submit"
              variant="primary"
              disabled={isLoading}
              className="w-full py-2.5 text-sm font-semibold rounded-xl shadow-md shadow-blue-500/15 mt-1"
            >
              {isLoading ? 'Creating your account...' : 'Create Free Account'}
            </Button>
          </form>

          <div className="auth-footer-prompt flex flex-col gap-1.5 items-center">
            <div className="flex items-center gap-1.5">
              <span>Already have an account?</span>
              <Link to="/login" className="auth-switch-link">
                Sign in →
              </Link>
            </div>
            <div className="text-[11px] text-slate-500">
              <span>Looking to register a workshop? </span>
              <Link to="/service-center/signup" className="text-blue-600 font-semibold hover:underline">
                Service Center Signup →
              </Link>
            </div>
          </div>
        </div>

        <div className="register-security-notice">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>Protected by AutoTrack Security Engine • Free & Instant Access</span>
        </div>
      </div>
    </div>
  );
};

export default Register;
