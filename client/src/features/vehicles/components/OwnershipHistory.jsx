import React, { useState, useEffect, useCallback } from 'react';
import { vehiclesAPI } from '../vehiclesAPI';
import './OwnershipHistory.css';

export default function OwnershipHistory({ vehicleId }) {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const limit = 10;

  const loadTransferHistory = useCallback(async () => {
    try {
      setLoading(true); setError('');
      const result = await vehiclesAPI.getTransferHistory(vehicleId, { page, limit });
      setTransfers(result.transfers || []);
    } catch (err) {
      setError(err.response?.data?.error || 'Failed to load transfer history');
      setTransfers([]);
    } finally { setLoading(false); }
  }, [vehicleId, page]);

  useEffect(() => { loadTransferHistory(); }, [loadTransferHistory]);

  if (loading) return <div className="ownership-history loading">Loading transfer history...</div>;
  if (error) return <div className="ownership-history error">{error}</div>;
  if (!transfers || transfers.length === 0) return <div className="ownership-history empty"><p>No transfer history available</p></div>;

  return (
    <div className="ownership-history">
      <h3>Transfer History</h3>
      <div className="transfer-timeline">
        {transfers.map((transfer, index) => (
          <div key={transfer.id} className="timeline-item">
            <div className="timeline-marker">
              <div className={`marker-dot status-${transfer.status}`} title={transfer.status}></div>
              {index !== transfers.length - 1 && <div className="marker-line"></div>}
            </div>
            <div className="timeline-content">
              <div className="transfer-card">
                <div className="card-header">
                  <span className={`status-badge status-${transfer.status}`}>
                    {transfer.status?.replace('_', ' ').toUpperCase() || 'PENDING'}
                  </span>
                  {/* ✅ FIX: Safe date formatting */}
                  <span className="date">
                    {transfer.created_at ? new Date(transfer.created_at).toLocaleDateString() : 'Unknown Date'}
                  </span>
                </div>

                <div className="card-body">
                  <div className="transfer-info">
                    <div className="from-to">
                      <div className="person">
                        <span className="label">From</span>
                        <span className="name">
                          {transfer.from_first_name && transfer.from_last_name
                            ? `${transfer.from_first_name} ${transfer.from_last_name}`
                            : 'Unknown User'}
                        </span>
                        <span className="email">{transfer.from_email}</span>
                      </div>
                      <div className="arrow">→</div>
                      <div className="person">
                        <span className="label">To</span>
                        {transfer.to_first_name && transfer.to_last_name ? (
                          <>
                            <span className="name">{transfer.to_first_name} {transfer.to_last_name}</span>
                            <span className="email">{transfer.to_email}</span>
                          </>
                        ) : (
                          <>
                            <span className="name">{transfer.recipient_name || 'Unregistered User'}</span>
                            <span className="email">{transfer.recipient_email}</span>
                          </>
                        )}
                      </div>
                    </div>
                    {transfer.transfer_reason && (
                      <div className="reason"><strong>Reason:</strong> {transfer.transfer_reason}</div>
                    )}
                    <div className="type-badge">
                      {transfer.transfer_type === 'registered' ? (
                        <span className="badge registered">Registered User Transfer</span>
                      ) : (
                        <span className="badge unregistered">Unregistered User Transfer</span>
                      )}
                    </div>
                  </div>
                </div>

                {(transfer.accepted_at || transfer.rejected_at) && (
                  <div className="card-footer">
                    {transfer.accepted_at && <span className="action-time">Accepted: {new Date(transfer.accepted_at).toLocaleDateString()}</span>}
                    {transfer.rejected_at && <span className="action-time rejected">Rejected: {new Date(transfer.rejected_at).toLocaleDateString()}</span>}
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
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