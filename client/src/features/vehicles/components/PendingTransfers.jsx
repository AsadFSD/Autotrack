import React, { useState, useEffect, useCallback } from 'react';
import { vehiclesAPI } from '../vehiclesAPI';
import './PendingTransfers.css';

export default function PendingTransfers() {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [processingId, setProcessingId] = useState(null);
  const limit = 10;

  const loadPendingTransfers = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const result = await vehiclesAPI.getPendingTransfers({ page, limit });
      setTransfers(result.transfers || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load pending transfers');
      setTransfers([]);
    } finally { setLoading(false); }
  }, [page]);

  useEffect(() => { loadPendingTransfers(); }, [loadPendingTransfers]);

  const handleAcceptTransfer = async (transfer) => {
    setProcessingId(transfer.id);
    try {
      await vehiclesAPI.acceptTransfer(transfer.vehicle_id, transfer.id);
      setTransfers(transfers.filter(t => t.id !== transfer.id));
    } catch (err) { setError(err.response?.data?.error || 'Failed to accept transfer'); }
    finally { setProcessingId(null); }
  };

  const handleRejectTransfer = async (transfer) => {
    setProcessingId(transfer.id);
    try {
      await vehiclesAPI.rejectTransfer(transfer.vehicle_id, transfer.id);
      setTransfers(transfers.filter(t => t.id !== transfer.id));
    } catch (err) { setError(err.response?.data?.error || 'Failed to reject transfer'); }
    finally { setProcessingId(null); }
  };

  if (loading) return <div className="pending-transfers loading">Loading pending transfers...</div>;
  if (error) return <div className="pending-transfers error">{error}</div>;
  if (!transfers || transfers.length === 0) return <div className="pending-transfers empty"><p>No pending transfers</p></div>;

  return (
    <div className="pending-transfers">
      <h3>Pending Vehicle Transfers</h3>
      <div className="transfers-list">
        {transfers.map((transfer) => {
          // ✅ FIX: Safely extract vehicle data whether it's flat or nested
          const vMake = transfer.make || transfer.vehicle?.make || 'Unknown';
          const vModel = transfer.model || transfer.vehicle?.model || '';
          const vYear = transfer.year || transfer.vehicle?.year || '';
          const vVin = transfer.vin || transfer.vehicle?.vin || 'N/A';

          return (
            <div key={transfer.id} className="transfer-item">
              <div className="transfer-header">
                <div className="vehicle-info">
                  <h4>{vMake} {vModel} {vYear && `(${vYear})`}</h4>
                  <p className="vin">VIN: {vVin}</p>
                </div>
                <div className="from-info">
                  <p className="from-label">From</p>
                  <p className="from-name">{transfer.from_first_name} {transfer.from_last_name}</p>
                  <p className="from-email">{transfer.from_email}</p>
                </div>
              </div>
              <div className="transfer-details">
                <p className="transfer-date">Sent: {transfer.created_at ? new Date(transfer.created_at).toLocaleDateString() : 'N/A'}</p>
                {transfer.license_plate && <p className="license-plate">License Plate: {transfer.license_plate}</p>}
              </div>
              <div className="transfer-actions">
                <button className="btn btn-accept" onClick={() => handleAcceptTransfer(transfer)} disabled={processingId === transfer.id}>
                  {processingId === transfer.id ? 'Processing...' : '✓ Accept Transfer'}
                </button>
                <button className="btn btn-reject" onClick={() => handleRejectTransfer(transfer)} disabled={processingId === transfer.id}>
                  {processingId === transfer.id ? 'Processing...' : '✗ Reject'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {transfers.length >= limit && (
        <div className="pagination">
          <button onClick={() => setPage(page - 1)} disabled={page === 1}>Previous</button>
          <span>Page {page}</span>
          <button onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}