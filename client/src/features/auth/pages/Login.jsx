import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { loginStart, loginSuccess, loginFailure } from '../authSlice';
import { authAPI } from '../authAPI';
import Input  from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import './Login.css';

const Login = () => {
  const dispatch  = useDispatch();
  const navigate  = useNavigate();
  const location  = useLocation();
  const { isLoading, error } = useSelector(s => s.auth);

  const from = location.state?.from?.pathname || '/dashboard';
  const pendingSearch = location.state?.pendingSearch || null;

  const [form, setForm] = useState({ email: '', password: '' });
  const [forgotEmail, setForgotEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotMsg, setForgotMsg] = useState('');
  const [forgotError, setForgotError] = useState('');
  const [showReset, setShowReset] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    dispatch(loginStart());
    try {
      const data = await authAPI.login(form);
      dispatch(loginSuccess(data));
      navigate(from, { replace: true, state: pendingSearch ? { pendingSearch } : undefined });
    } catch (err) {
      dispatch(loginFailure(err.response?.data?.message || 'Login failed'));
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMsg('');
    try {
      const res = await authAPI.forgotPassword(forgotEmail);
      setForgotMsg(res.message || 'Reset email sent if account exists.');
      setShowReset(true);
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Could not send reset email');
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setForgotError('');
    setForgotMsg('');
    try {
      await authAPI.resetPassword({ token: resetToken, password: newPassword });
      setForgotMsg('Password updated successfully. You can sign in now.');
      setResetToken('');
      setNewPassword('');
    } catch (err) {
      setForgotError(err.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <div className="login-page">
      <div className="login-card card animate-fade-up">
        <Link to="/" className="login-back">← Back to home</Link>
        <h1>Welcome back</h1>
        <p>Sign in to your AutoTrack account</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <Input type="email"    name="email"    placeholder="Email address" value={form.email}    onChange={handleChange} required />
          <Input type="password" name="password" placeholder="Password"      value={form.password} onChange={handleChange} required />
          <Button type="submit" variant="primary" disabled={isLoading} fullWidth>
            {isLoading ? 'Signing in…' : 'Sign in'}
          </Button>
        </form>

        <div className="forgot-panel">
          <h3>Forgot password?</h3>
          <form onSubmit={handleForgotPassword} className="forgot-form">
            <Input
              type="email"
              name="forgotEmail"
              placeholder="Enter your account email"
              value={forgotEmail}
              onChange={(e) => setForgotEmail(e.target.value)}
              required
            />
            <Button type="submit" variant="secondary" fullWidth>Send one-time reset email</Button>
          </form>
          {showReset && (
            <form onSubmit={handleResetPassword} className="forgot-form">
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
                placeholder="New password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                required
              />
              <Button type="submit" variant="primary" fullWidth>Reset password</Button>
            </form>
          )}
          {forgotMsg && <p className="forgot-success">{forgotMsg}</p>}
          {forgotError && <p className="forgot-error">{forgotError}</p>}
        </div>

        <p className="register-link">
          No account? <Link to="/register">Create one free →</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;
