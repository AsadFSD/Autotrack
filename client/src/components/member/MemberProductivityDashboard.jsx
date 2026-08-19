import React, { useEffect, useState } from 'react';
import { FaSpinner } from 'react-icons/fa';
import TrustScoreDisplay from './TrustScoreDisplay';
import './MemberProductivityDashboard.css';

/**
 * MemberProductivityDashboard - Shows detailed member productivity metrics for service centers
 * 
 * Props:
 * - serviceCenterId: string - the service center ID to fetch metrics for
 * - onMemberClick: function (optional) - callback when member is clicked
 * - apiClient: object - API client with getMemberMetrics method
 */
export default function MemberProductivityDashboard({
  serviceCenterId,
  onMemberClick,
  apiClient,
}) {
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('trust_score');
  const [filterCategory, setFilterCategory] = useState('all');

  useEffect(() => {
    if (!serviceCenterId || !apiClient) {
      setLoading(false);
      return;
    }

    const fetchMetrics = async () => {
      try {
        setLoading(true);
        const data = await apiClient.getServiceCenterMemberMetrics(serviceCenterId);
        setMembers(data || []);
        setError(null);
      } catch (err) {
        setError(err.message || 'Failed to load member metrics');
        setMembers([]);
      } finally {
        setLoading(false);
      }
    };

    fetchMetrics();
  }, [serviceCenterId, apiClient]);

  const sortedMembers = [...members].sort((a, b) => {
    switch (sortBy) {
      case 'trust_score':
        return (b.trust_score || 0) - (a.trust_score || 0);
      case 'assignments':
        return (b.total_assignments || 0) - (a.total_assignments || 0);
      case 'efficiency':
        return (b.efficiency_score || 0) - (a.efficiency_score || 0);
      case 'name':
        return (a.member_name || '').localeCompare(b.member_name || '');
      default:
        return 0;
    }
  });

  const filteredMembers = sortedMembers.filter((member) => {
    if (filterCategory === 'all') return true;
    const score = Math.round((member.trust_score || 0) * 100);
    if (filterCategory === 'green') return score >= 70;
    if (filterCategory === 'yellow') return score >= 40 && score < 70;
    if (filterCategory === 'red') return score < 40;
    return true;
  });

  if (loading) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <FaSpinner style={{ animation: 'spin 1s linear infinite', fontSize: '2rem', color: '#1e40af' }} />
        <p style={{ marginTop: '1rem', color: '#64748b' }}>Loading member metrics...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '2rem', background: 'rgba(220, 38, 38, 0.1)', borderRadius: 12, color: '#dc2626' }}>
        <strong>Error:</strong> {error}
      </div>
    );
  }

  if (members.length === 0) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
        <p>No members to display</p>
      </div>
    );
  }

  const getStatusIcon = (score) => {
    const percentage = Math.round((score || 0) * 100);
    if (percentage >= 70) return '✅';
    if (percentage >= 40) return '⚠️';
    return '❌';
  };

  const stats = {
    total: members.length,
    green: members.filter((m) => Math.round((m.trust_score || 0) * 100) >= 70).length,
    yellow: members.filter((m) => {
      const score = Math.round((m.trust_score || 0) * 100);
      return score >= 40 && score < 70;
    }).length,
    red: members.filter((m) => Math.round((m.trust_score || 0) * 100) < 40).length,
  };

  return (
    <div className="member-productivity-dashboard">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-label">Total Members</div>
          <div className="stat-value">{stats.total}</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: '#059669' }}>
          <div className="stat-label">✅ Green</div>
          <div className="stat-value" style={{ color: '#059669' }}>{stats.green}</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: '#d97706' }}>
          <div className="stat-label">⚠️ Yellow</div>
          <div className="stat-value" style={{ color: '#d97706' }}>{stats.yellow}</div>
        </div>
        <div className="stat-card" style={{ borderLeftColor: '#dc2626' }}>
          <div className="stat-label">❌ Red</div>
          <div className="stat-value" style={{ color: '#dc2626' }}>{stats.red}</div>
        </div>
      </div>

      <div className="controls-section">
        <div className="control-group">
          <label>Sort by:</label>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="trust_score">Trust Score (High → Low)</option>
            <option value="assignments">Assignments (High → Low)</option>
            <option value="efficiency">Efficiency (High → Low)</option>
            <option value="name">Name (A → Z)</option>
          </select>
        </div>
        <div className="control-group">
          <label>Filter by:</label>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)}>
            <option value="all">All Members ({members.length})</option>
            <option value="green">Green ({stats.green})</option>
            <option value="yellow">Yellow ({stats.yellow})</option>
            <option value="red">Red ({stats.red})</option>
          </select>
        </div>
      </div>

      <div className="members-table-container">
        <table className="members-table">
          <thead>
            <tr>
              <th>Member</th>
              <th>Trust Score</th>
              <th>Assignments</th>
              <th>Completions</th>
              <th>Avg Rating</th>
              <th>Efficiency</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filteredMembers.map((member) => {
              const percentage = Math.round((member.trust_score || 0) * 100);
              const completionRate =
                member.total_assignments > 0
                  ? Math.round((member.total_completions / member.total_assignments) * 100)
                  : 0;

              return (
                <tr
                  key={member.member_id}
                  onClick={() => onMemberClick?.(member)}
                  style={{ cursor: onMemberClick ? 'pointer' : 'default' }}
                  className="member-row"
                >
                  <td>
                    <div className="member-info">
                      <div className="member-name">{member.member_name || 'Unknown'}</div>
                      <div className="member-email">{member.member_email || ''}</div>
                    </div>
                  </td>
                  <td>
                    <TrustScoreDisplay
                      score={member.trust_score}
                      size="sm"
                      showPercentage={true}
                      showCategory={false}
                      compact={true}
                    />
                  </td>
                  <td className="numeric">{member.total_assignments || 0}</td>
                  <td className="numeric">
                    {member.total_completions || 0}
                    <div className="sub-text">{completionRate}%</div>
                  </td>
                  <td className="numeric">
                    {member.avg_rating ? member.avg_rating.toFixed(1) : '—'}⭐
                  </td>
                  <td className="numeric">
                    <div style={{ color: member.efficiency_score >= 80 ? '#059669' : '#d97706' }}>
                      {member.efficiency_score || 0}%
                    </div>
                  </td>
                  <td style={{ textAlign: 'center', fontSize: '1.2rem' }}>
                    {getStatusIcon(member.trust_score)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {filteredMembers.length === 0 && (
        <div style={{ padding: '2rem', textAlign: 'center', color: '#94a3b8' }}>
          No members match the selected filter
        </div>
      )}
    </div>
  );
}
