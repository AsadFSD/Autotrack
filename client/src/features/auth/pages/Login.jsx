import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import {
  Mail,
  Lock,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  KeyRound,
  AlertCircle,
  CheckCircle2,
  Car,
  ChevronDown,
  ChevronUp
} from 'lucide-react';
import { loginStart, loginSuccess, loginFailure } from '../authSlice';
import { authAPI } from '../authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';

const Login = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { isLoading, error } = useSelector((s) => s.auth);

  const searchParams = new URLSearchParams(location.search);
  const isExpired = searchParams.get('expired') === 'true';
  const redirectParam = searchParams.get('redirect');
  const from = redirectParam ? decodeURIComponent(redirectParam) : (location.state?.from?.pathname || '/dashboard');
  const pendingSearch = location.state?.pendingSearch || null;

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotPanel, setShowForgotPanel] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [showReset, setShowReset] = useState(false);
  const [isForgotLoading, setIsForgotLoading] = useState(false);
  const [isResetLoading, setIsResetLoading] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(loginStart());
    try {
      const data = await authAPI.login(form);
      dispatch(loginSuccess(data));
      navigate(from, { replace: true, state: pendingSearch ? { pendingSearch } : undefined });
    } catch (err) {
      const errorMessage =
        err.response?.data?.message ||
        err.response?.data?.error ||
        (err.code === 'ECONNABORTED' || err.message?.includes('timeout')
          ? 'Request timed out. Please ensure the backend server is running and try again.'
          : err.message === 'Network Error'
            ? 'Unable to connect to backend server. Please verify the backend is running.'
            : 'Invalid email or password. Please try again.');
      dispatch(loginFailure(errorMessage));
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMsg('');
    setIsForgotLoading(true);
    try {
      const res = await authAPI.forgotPassword(forgotEmail);
      setForgotMsg(res.message || 'Reset email sent if account exists.');
      setShowReset(true);
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Could not send reset email');
    } finally {
      setIsForgotLoading(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMsg('');
    setIsResetLoading(true);
    try {
      await authAPI.resetPassword({ token: resetToken, password: newPassword });
      setForgotMsg('Password updated successfully. You can sign in now.');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Reset failed');
    } finally {
      setIsResetLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-card-container">
        <div className="login-header-section">
          <Link to="/" className="login-back-btn" title="Back to Homepage">
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </Link>

          <div className="login-brand-badge">
            <div className="login-brand-icon">
              <Car className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="login-brand-name">AutoTrack</div>
              <div className="login-brand-tagline">Vehicle Care & Service Tracker</div>
            </div>
          </div>
        </div>

        <div className="login-card">
          <div className="login-title-group">
            <h1>Welcome back</h1>
            <p>Enter your credentials to access your vehicles and services</p>
          </div>

          {isExpired && (
            <div className="mb-4 p-3.5 bg-amber-50 border border-amber-200 rounded-xl flex items-center gap-2.5 text-amber-900 text-xs animate-fade-in font-medium">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Your session has expired. Please sign in again to continue to your dashboard.</span>
            </div>
          )}

          {location.state?.resetSuccessNotice && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-emerald-800 text-xs animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Password successfully reset! Please sign in with your new password below.</span>
            </div>
          )}

          {location.state?.emailConfirmedNotice && (
            <div className="mb-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-emerald-800 text-xs animate-fade-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Account created successfully!</p>
                <p className="text-[11px] text-emerald-700 mt-0.5">
                  A confirmation email has been dispatched to <strong>{location.state?.email || 'your email'}</strong>. You can now sign in below.
                </p>
              </div>
            </div>
          )}

          {error && (
            <div className="auth-alert error">
              <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="auth-main-form">
            <Input
              label="Email Address"
              type="email"
              name="email"
              placeholder="name@example.com"
              value={form.email}
              onChange={handleChange}
              leftIcon={<Mail className="w-4 h-4" />}
              required
              autoComplete="email"
            />

            <Input
              label="Password"
              type={showPassword ? 'text' : 'password'}
              name="password"
              placeholder="Enter your password"
              value={form.password}
              onChange={handleChange}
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
              autoComplete="current-password"
            />

            <div className="flex items-center justify-between pt-0.5 pb-1">
              <button
                type="button"
                onClick={() => setShowForgotPanel(!showForgotPanel)}
                className="text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors inline-flex items-center gap-1"
              >
                <span>Forgot password?</span>
                {showForgotPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              disabled={isLoading}
              className="w-full py-2.5 text-sm font-semibold rounded-xl shadow-md shadow-blue-500/15"
            >
              {isLoading ? 'Signing in…' : 'Sign in to Dashboard'}
            </Button>
          </form>

          {showForgotPanel && (
            <div className="forgot-panel animate-fade-in">
              <div className="forgot-panel-header">
                <KeyRound className="w-4 h-4 text-blue-600" />
                <h3>Account Recovery</h3>
              </div>
              <p className="forgot-panel-desc">
                Enter your registered email address and we'll send you a password reset code.
              </p>

              <form onSubmit={handleForgotPassword} className="forgot-subform">
                <Input
                  type="email"
                  name="forgotEmail"
                  placeholder="Enter your account email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  leftIcon={<Mail className="w-4 h-4" />}
                  required
                />
                <Button
                  type="submit"
                  variant="secondary"
                  disabled={isForgotLoading}
                  className="w-full py-2 text-xs font-semibold"
                >
                  {isForgotLoading ? 'Sending link...' : 'Send reset code'}
                </Button>
              </form>

              {showReset && (
                <form onSubmit={handleResetPassword} className="forgot-subform mt-3 pt-3 border-t border-slate-100">
                  <div className="text-xs font-semibold text-slate-700 mb-1">Enter code & new password:</div>
                  <Input
                    type="text"
                    name="resetToken"
                    placeholder="Paste reset token from email"
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    required
                  />
                  <Input
                    type="password"
                    name="newPassword"
                    placeholder="New password (8+ chars)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Button
                    type="submit"
                    variant="primary"
                    disabled={isResetLoading}
                    className="w-full py-2 text-xs font-semibold"
                  >
                    {isResetLoading ? 'Updating password...' : 'Confirm New Password'}
                  </Button>
                </form>
              )}

              {forgotMsg && (
                <div className="auth-alert success mt-2">
                  <CheckCircle2 className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                  <span>{forgotMsg}</span>
                </div>
              )}
              {forgotError && (
                <div className="auth-alert error mt-2">
                  <AlertCircle className="w-4 h-4 flex-shrink-0 text-rose-600" />
                  <span>{forgotError}</span>
                </div>
              )}
            </div>
          )}

          <div className="auth-footer-prompt flex flex-col gap-1.5 items-center">
            <div className="flex items-center gap-1.5">
              <span>Don't have an account?</span>
              <Link to="/register" className="auth-switch-link">
                Create one free →
              </Link>
            </div>
            <div className="text-[11px] text-slate-500">
              <span>Workshop or mechanic? </span>
              <Link to="/service-center/signup" className="text-blue-600 font-semibold hover:underline">
                Register Service Center →
              </Link>
            </div>
          </div>
        </div>

        <div className="login-security-notice">
          <ShieldCheck className="w-4 h-4 text-emerald-600" />
          <span>256-Bit TLS Encryption • Verified Automotive Security</span>
        </div>
      </div>
    </div>
  );
};

export default Login;
