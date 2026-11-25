import React, { useState } from 'react';
import { usersAPI } from '../../users/usersAPI';
import { vehiclesAPI } from '../vehiclesAPI';

export default function TransferModal({ vehicle, onClose, onSuccess }) {
  const [transferType, setTransferType] = useState('registered');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientName, setRecipientName] = useState('');
  const [selectedRecipient, setSelectedRecipient] = useState(null);
  const [transferReason, setTransferReason] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [step, setStep] = useState(1);

  const handleSearch = async (e) => {
    e.preventDefault();
    const query = recipientSearch.trim().replace(/^@/, '');

    if (!query) {
      setError('Please enter a username or user UUID');
      return;
    }

    setLoading(true);
    setError('');
    try {
      const user = await usersAPI.getById(query);
      if (user && user.id) {
        setSelectedRecipient(user);
        setRecipientEmail(user.email);
      } else {
        setError(`No user found matching '@${query}'.`);
      }
    } catch (err) {
      setError('User not found. Please verify the username and try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectRecipient = (user) => {
    setSelectedRecipient(user);
    setRecipientEmail(user.email);
  };

  const handleInitiateTransfer = async () => {
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      let transferData = { transferType, transferReason };

      if (transferType === 'registered') {
        if (!selectedRecipient) {
          setError('Please select a recipient');
          setLoading(false);
          return;
        }
        transferData.recipientEmail = selectedRecipient.email;
        transferData.recipientId = selectedRecipient.id;
      } else {
        if (!recipientEmail || !recipientName) {
          setError('Please enter recipient email and name');
          setLoading(false);
          return;
        }
        transferData.recipientEmail = recipientEmail;
        transferData.recipientName = recipientName;
      }

      const response = await vehiclesAPI.initiateTransfer(vehicle.id, transferData);
      setSuccess(`Transfer initiated successfully! ${transferType === 'registered' ? 'The recipient has been notified.' : 'An invitation email has been sent.'
        }`);

      setTimeout(() => {
        if (onSuccess) onSuccess(response);
        onClose();
      }, 2000);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to initiate transfer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content transfer-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>Transfer Vehicle</h2>
          <button className="close-btn" onClick={onClose}>&times;</button>
        </div>

        <div className="modal-body">
          <div className="vehicle-info">
            <h4>Vehicle Details</h4>
            <p><strong>Make/Model:</strong> {vehicle.make} {vehicle.model} ({vehicle.year})</p>
            <p><strong>VIN:</strong> {vehicle.vin}</p>
          </div>

          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}

          {step === 1 && (
            <div className="transfer-step">
              <h4>Choose Transfer Type</h4>
              <div className="transfer-type-options">
                <label className="option-label">
                  <input type="radio" name="transferType" value="registered" checked={transferType === 'registered'} onChange={() => setTransferType('registered')} />
                  <span className="option-content">
                    <strong>Transfer to Registered User</strong>
                    <small>Enter unique username (like @janedoe)</small>
                  </span>
                </label>
                <label className="option-label">
                  <input type="radio" name="transferType" value="unregistered" checked={transferType === 'unregistered'} onChange={() => setTransferType('unregistered')} />
                  <span className="option-content">
                    <strong>Transfer to Unregistered Owner</strong>
                    <small>Send invitation email to new owner</small>
                  </span>
                </label>
              </div>
              <button className="btn btn-primary" onClick={() => setStep(2)} style={{ marginTop: '1rem' }}>Next</button>
            </div>
          )}

          {step === 2 && (
            <div className="transfer-step">
              <h4>{transferType === 'registered' ? 'Find Recipient by Username' : 'Enter New Owner Information'}</h4>

              {transferType === 'registered' ? (
                <>
                  <form onSubmit={handleSearch}>
                    <div className="form-group">
                      <label>Recipient Username</label>
                      <input
                        type="text"
                        placeholder="Username"
                        value={recipientSearch}
                        onChange={(e) => setRecipientSearch(e.target.value)}
                        disabled={loading || selectedRecipient !== null}
                        autoComplete="off"
                      />
                      {!selectedRecipient && (
                        <button type="submit" className="btn btn-secondary" disabled={loading} style={{ marginTop: '0.5rem' }}>
                          {loading ? 'Searching...' : 'Find User'}
                        </button>
                      )}
                    </div>
                  </form>

                  {selectedRecipient && (
                    <div className="selected-recipient" style={{ padding: '1rem', background: 'var(--bg-secondary, #f0f8ff)', borderRadius: '4px', marginTop: '1rem' }}>
                      <p style={{ margin: '0.5rem 0' }}><strong>Selected Recipient:</strong></p>
                      <p style={{ margin: '0.5rem 0' }}>
                        {selectedRecipient.first_name} {selectedRecipient.last_name}
                        {selectedRecipient.username && <span style={{ marginLeft: '0.5rem', color: '#2563eb', fontWeight: 'bold' }}>@{selectedRecipient.username}</span>}
                      </p>
                      <p style={{ margin: '0.5rem 0', fontSize: '0.9em' }}>{selectedRecipient.email}</p>
                      <button className="btn btn-sm btn-secondary" onClick={() => { setSelectedRecipient(null); setRecipientEmail(''); setRecipientSearch(''); }}>
                        Change
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                  <div className="form-group">
                    <label>New Owner Email</label>
                    <input type="email" placeholder="newowner@example.com" value={recipientEmail} onChange={(e) => setRecipientEmail(e.target.value)} />
                  </div>
                  <div className="form-group">
                    <label>New Owner Name</label>
                    <input type="text" placeholder="Full name" value={recipientName} onChange={(e) => setRecipientName(e.target.value)} />
                  </div>
                  <small style={{ color: 'var(--text-secondary, #666)' }}>
                    An invitation email will be sent to this address. The recipient can create an account to accept the transfer.
                  </small>
                </div>
              )}

              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '1rem' }}>
                <button className="btn btn-secondary" onClick={() => { setStep(1); setSelectedRecipient(null); }}>Back</button>
                <button
                  className="btn btn-primary"
                  onClick={() => setStep(3)}
                  disabled={transferType === 'registered' ? !selectedRecipient : !recipientEmail || !recipientName}
                >
                  Review & Transfer
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="transfer-step">
              <h4>Confirm Transfer</h4>
              <div className="confirmation-details" style={{ background: 'var(--bg-secondary, #f9f9f9)', padding: '1rem', borderRadius: '4px', marginBottom: '1rem' }}>
                <p><strong>Vehicle:</strong> {vehicle.make} {vehicle.model} {vehicle.year}</p>
                <p><strong>VIN:</strong> {vehicle.vin}</p>
                <p>
                  <strong>Transferring to:</strong> {' '}
                  {transferType === 'registered'
                    ? `${selectedRecipient.first_name} ${selectedRecipient.last_name} (${selectedRecipient.email})`
                    : `${recipientName} (${recipientEmail})`}
                </p>
              </div>

              <div className="form-group">
                <label>Reason for Transfer (optional)</label>
                <textarea placeholder="e.g., Sold vehicle, Gifting to family member..." value={transferReason} onChange={(e) => setTransferReason(e.target.value)} rows={3} />
              </div>

              <div className="info-box" style={{ background: 'var(--warning-bg, #fff3cd)', padding: '1rem', borderRadius: '4px', marginBottom: '1rem', border: '1px solid var(--warning-border, #ffc107)', color: 'var(--warning-text, #856404)' }}>
                <p style={{ margin: '0' }}>
                  <strong>Important:</strong> Once you transfer this vehicle, ownership will be updated after the recipient accepts.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn btn-secondary" onClick={() => setStep(2)} disabled={loading}>Back</button>
                <button className="btn btn-danger" onClick={handleInitiateTransfer} disabled={loading}>
                  {loading ? 'Processing...' : 'Transfer Vehicle'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}