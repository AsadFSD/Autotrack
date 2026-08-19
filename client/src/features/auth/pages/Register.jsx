import React, { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, Link } from 'react-router-dom';
import { loginStart, loginSuccess, loginFailure } from '../authSlice';
import { authAPI } from '../authAPI';
import Input from '../../../components/common/Input';
import Button from '../../../components/common/Button';
import './Register.css';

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

  const [validationErrors, setValidationErrors] = useState({});

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    // Clear validation error for this field
    if (validationErrors[e.target.name]) {
      setValidationErrors({ ...validationErrors, [e.target.name]: '' });
    }
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = 'Name is required';
    if (!formData.email.trim()) errors.email = 'Email is required';
    else if (!/\S+@\S+\.\S+/.test(formData.email)) errors.email = 'Email is invalid';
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
      // Remove confirmPassword before sending
      const userData = { ...formData };
      delete userData.confirmPassword;
      const data = await authAPI.register(userData);
      // Auto-login after registration
      dispatch(loginSuccess(data));
      navigate('/');
    } catch (err) {
      dispatch(loginFailure(err.response?.data?.message || 'Registration failed'));
    }
  };

  return (
    <div className="register-page">
      <div className="register-card card">
        <button
          type="button"
          aria-label="Close"
          className="auth-close-btn"
          onClick={() => navigate('/')}
          style={{
            position: 'absolute',
            right: 12,
            top: 12,
            background: 'transparent',
            border: 'none',
            fontSize: 20,
            cursor: 'pointer',
          }}
        >
          ×
        </button>
        <h1>Create Account</h1>
        <p>Join AutoTrack to manage your vehicles</p>

        {error && <div className="error-message">{error}</div>}

        <form onSubmit={handleSubmit}>
          <Input
            label="Full Name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            error={validationErrors.name}
            required
          />
          <Input
            label="Email"
            type="email"
            name="email"
            value={formData.email}
            onChange={handleChange}
            error={validationErrors.email}
            required
          />
          <Input
            label="Password"
            type="password"
            name="password"
            value={formData.password}
            onChange={handleChange}
            error={validationErrors.password}
            required
          />
          {formData.password && (
            <div className="password-hint">
              <strong>Password must contain:</strong>
              <div className="password-hint-list">
                <div>✓ At least 8 characters</div>
                <div>✓ One uppercase letter (A-Z)</div>
                <div>✓ One lowercase letter (a-z)</div>
                <div>✓ One number (0-9)</div>
              </div>
            </div>
          )}
          <Input
            label="Confirm Password"
            type="password"
            name="confirmPassword"
            value={formData.confirmPassword}
            onChange={handleChange}
            error={validationErrors.confirmPassword}
            required
          />
          <Button type="submit" variant="primary" disabled={isLoading} fullWidth>
            {isLoading ? 'Creating account...' : 'Register'}
          </Button>
        </form>

        <p className="login-link">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default Register;