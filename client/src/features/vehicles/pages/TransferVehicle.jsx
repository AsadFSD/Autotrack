import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { vehiclesAPI } from '../vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import Button from '../../../components/common/Button';
import Card from '../../../components/common/Card';
import { FaArrowRight } from 'react-icons/fa';
import { getFullName } from '../../../utils/nameUtils';

export default function TransferVehicle() {
  const navigate = useNavigate();
  const [vin, setVin] = useState('');
  const [toUserId, setToUserId] = useState('');
  const [vehicle, setVehicle] = useState(null);
  const [toUser, setToUser] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState(1);

  const handleFindVehicle = async (e) => {
    e.preventDefault();
    if (!vin.trim()) { setError('VIN is required'); return; }
    setLoading(true); setError(''); setSuccess('');
    try {
      const data = await vehiclesAPI.getAll({ vin: vin.trim(), limit: 1 });
      const foundVehicle = data.vehicles?.[0] || data[0];
      if (!foundVehicle) {
        setError('Vehicle with this VIN not found');
        setVehicle(null);
      } else {
        setVehicle(foundVehicle);
        setStep(2);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to find vehicle');
      setVehicle(null);
    } finally { setLoading(false); }
  };

  const handleFindRecipient = async (e) => {
    e.preventDefault();
    // ✅ UPDATED: Changed error message to say UUID
    if (!toUserId.trim()) { setError('Recipient UUID is required'); return; }
    
    setLoading(true); setError('');
    try {
      const userData = await usersAPI.getById(toUserId.trim());
      setToUser(userData);
      setStep(3);
    } catch (err) {
      setError('User not found. Please verify the UUID and try again.');
      setToUser(null);
    } finally { setLoading(false); }
  };

  const handleTransfer = async () => {
    if (!vehicle || !toUser) { setError('Missing vehicle or recipient information'); return; }
    setLoading(true); setError(''); setSuccess('');
    try {
      await vehiclesAPI.transferVehicle(vehicle.id, { to_user_id: toUser.id, transfer_reason: 'Manual ownership transfer' });
      setSuccess(`Vehicle successfully transferred to ${getFullName(toUser)}!`);
      setTimeout(() => navigate('/dashboard/vehicles'), 2000);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to transfer vehicle');
    } finally { setLoading(false); }
  };

  return (
    <div className="transfer-vehicle-page">
      <div className="page-header">
        <h1 style={{ color: 'var(--text-primary)' }}>Transfer Vehicle Ownership</h1>
        <p className="help-text" style={{ color: 'var(--text-secondary)' }}>Transfer vehicle ownership by VIN. Requires verification.</p>
      </div>

      {error && <div className="error-message" style={{ marginBottom: '1rem' }}>{error}</div>}
      {success && <div className="success-message" style={{ marginBottom: '1rem' }}>{success}</div>}

      {step === 1 && (
        <Card>
          <h3 style={{ color: 'var(--text-primary)' }}>Step 1: Find Vehicle by VIN</h3>
          <form onSubmit={handleFindVehicle}>
            <div className="form-group">
              <label style={{ color: 'var(--text-primary)' }}>Vehicle VIN</label>
              <input type="text" className="input-field" placeholder="Enter vehicle VIN..." value={vin} onChange={(e) => setVin(e.target.value)} required autoComplete="off" />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              <Button type="submit" disabled={loading}>{loading ? 'Searching...' : 'Search Vehicle'}</Button>
            </div>
          </form>
        </Card>
      )}

      {step === 2 && vehicle && (
        <Card>
          <h3 style={{ color: 'var(--text-primary)' }}>Step 2: Verify Vehicle & Select New Owner</h3>
          <div style={{ background: 'var(--bg-secondary)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', border: '1px solid var(--border-color, #e9ecef)' }}>
            <h4 style={{ color: 'var(--text-primary)', marginTop: 0 }}>Current Vehicle Details</h4>
            <p style={{ color: 'var(--text-primary)' }}><strong>Make:</strong> {vehicle.make} {vehicle.model}</p>
            <p style={{ color: 'var(--text-primary)' }}><strong>Year:</strong> {vehicle.year}</p>
            <p style={{ color: 'var(--text-primary)' }}><strong>VIN:</strong> {vehicle.vin}</p>
            <p style={{ color: 'var(--text-primary)' }}><strong>License Plate:</strong> {vehicle.license_plate || 'N/A'}</p>
            <p style={{ color: 'var(--text-primary)' }}><strong>Current Owner ID:</strong> {vehicle.current_owner_id || vehicle.owner_id}</p>
          </div>
          
          <form onSubmit={handleFindRecipient}>
            <div className="form-group">
              {/* ✅ UPDATED: Changed label and placeholder to UUID */}
              <label style={{ color: 'var(--text-primary)' }}>New Owner UUID</label>
              <input 
                type="text" 
                className="input-field" 
                placeholder="Paste new owner UUID..." 
                value={toUserId} 
                onChange={(e) => setToUserId(e.target.value)} 
                required 
                autoComplete="off"
              />
            </div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '1rem' }}>
              <Button type="submit" disabled={loading}>{loading ? 'Searching...' : 'Find User'}</Button>
              <Button variant="secondary" type="button" onClick={() => setStep(1)}>Back</Button>
            </div>
          </form>
        </Card>
      )}

      {step === 3 && vehicle && toUser && (
        <Card>
          <h3 style={{ color: 'var(--text-primary)' }}>Step 3: Confirm Transfer</h3>
          
          <div className="transfer-step-grid">
            <div className="transfer-step-box">
              <h4>Current Owner</h4>
              <p><strong>{vehicle.current_owner_id || vehicle.owner_id}</strong></p>
            </div>
            <div className="transfer-arrow"><FaArrowRight /></div>
            <div className="transfer-step-box">
              <h4>New Owner</h4>
              <p><strong>{getFullName(toUser)}</strong></p>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)' }}>{toUser.email}</p>
            </div>
          </div>

          <div style={{ background: 'var(--warning-bg, #fff3cd)', border: '1px solid var(--warning-border, #ffc107)', padding: '1rem', borderRadius: '8px', marginBottom: '1rem', color: 'var(--warning-text, #856404)' }}>
            <p style={{ margin: 0 }}>
              <strong>⚠️ Important:</strong> This transfer will update the vehicle ownership record. Ensure the recipient has been verified before proceeding.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <Button onClick={handleTransfer} disabled={loading} style={{ flex: 1, minWidth: '150px' }}>
              {loading ? 'Transferring...' : 'Confirm Transfer'}
            </Button>
            <Button variant="secondary" onClick={() => { setStep(2); setToUser(null); setToUserId(''); }} style={{ flex: 1, minWidth: '150px' }}>
              Back
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}