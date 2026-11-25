import React, { useEffect, useState } from 'react';
import { servicesAPI } from '../servicesAPI'; 
import Loader from '../../../components/common/Loader';
import Card from '../../../components/common/Card';

const UserServiceHistory = ({ userId, title }) => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const limit = 10;

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setLoading(true);
    
    servicesAPI.getByUser(userId, { page, limit })
      .then(data => {
        if (cancelled) return;
        setRecords(data.records || []);
        setTotal(data.total || 0);
        setError(null);
      })
      .catch(err => {
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load');
      })
      .finally(() => { if (!cancelled) setLoading(false); });
      
    return () => { cancelled = true; };
  }, [userId, page]);

  if (loading) return <Loader />;
  if (error) return <div className="error-message">{error}</div>;

  const fmt = n => new Intl.NumberFormat('en-PK', { style: 'currency', currency: 'PKR', maximumFractionDigits: 0 }).format(n || 0);

  return (
    <Card className="user-history-section">
      <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
        <h3 style={{ margin: 0 }}>{title || 'Service History'}</h3>
        <span style={{ fontSize: 'var(--text-xs)', color: 'var(--muted)' }}>{total} record(s)</span>
      </div>

      {records.length === 0 ? (
        <p className="no-data">No service records found.</p>
      ) : (
        <>
          <div style={{ overflowX: 'auto' }}>
            <table className="at-table services-table" style={{ marginBottom: 0, width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Date</th>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Vehicle</th>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Service</th>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Technician</th>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Mileage</th>
                  <th style={{ padding: '12px', textAlign: 'left' }}>Cost</th>
                </tr>
              </thead>
              <tbody>
                {records.map(r => {
                  const technician = (r.assigned_members && r.assigned_members.length > 0)
                    ? r.assigned_members.map(m => m.member_name || 'Technician').join(', ')
                    : (r.technician_name || '—');
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                      <td style={{ padding: '12px' }}>{r.service_date ? new Date(r.service_date).toLocaleDateString('en-PK') : '–'}</td>
                      <td style={{ padding: '12px' }}>{r.vehicle?.make} {r.vehicle?.model}</td>
                      <td style={{ padding: '12px' }}>{r.service_type}</td>
                      <td style={{ padding: '12px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', fontWeight: '500' }}>
                          {technician}
                        </span>
                      </td>
                      <td style={{ padding: '12px' }}>{r.mileage ? `${r.mileage.toLocaleString()} km` : '–'}</td>
                      <td style={{ padding: '12px' }}>{fmt(r.cost)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {total > limit && (
            <div className="pagination" style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginTop: '1.5rem' }}>
              <button disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
              <span>Page {page} of {Math.ceil(total / limit)}</span>
              <button disabled={page * limit >= total} onClick={() => setPage(p => p + 1)}>Next →</button>
            </div>
          )}
        </>
      )}
    </Card>
  );
};

export default UserServiceHistory;