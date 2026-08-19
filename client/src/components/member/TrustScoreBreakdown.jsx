import React, { useState } from 'react';
import { FaChevronDown } from 'react-icons/fa';

/**
 * TrustScoreBreakdown - Shows detailed trust score metrics and recent activity
 * 
 * Props:
 * - memberId: string
 * - score: number (0-1.0)
 * - metrics: object with detailed breakdown
 *   {
 *     total_assignments: number,
 *     total_completions: number,
 *     avg_rating: number,
 *     flags_count: number,
 *     verifications_count: number,
 *     days_since_last_assignment: number,
 *     days_since_last_verification: number,
 *     category: 'Red' | 'Yellow' | 'Green'
 *   }
 * - onViewActivity: function (optional) - callback when user clicks to view full activity
 */
export default function TrustScoreBreakdown({
  memberId,
  score = 0,
  metrics = {},
  onViewActivity,
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const percentage = Math.round((score || 0) * 100);

  let statusColor, statusBg;
  if (percentage >= 70) {
    statusColor = '#059669';
    statusBg = 'rgba(5, 150, 105, 0.1)';
  } else if (percentage >= 40) {
    statusColor = '#d97706';
    statusBg = 'rgba(217, 119, 6, 0.1)';
  } else {
    statusColor = '#dc2626';
    statusBg = 'rgba(220, 38, 38, 0.1)';
  }

  const categoryEmoji = {
    Green: '✅',
    Yellow: '⚠️',
    Red: '❌',
  };

  return (
    <div
      style={{
        background: '#fff',
        border: `1px solid ${statusBg}`,
        borderRadius: 12,
        overflow: 'hidden',
      }}
    >
      <div
        onClick={() => setIsExpanded(!isExpanded)}
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '1rem',
          background: statusBg,
          cursor: 'pointer',
          userSelect: 'none',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{ fontSize: '1.5rem' }}>{categoryEmoji[metrics.category] || '❓'}</div>
          <div>
            <div style={{ fontWeight: 700, color: '#0f172a' }}>
              Trust Score: <span style={{ color: statusColor, fontSize: '1.2rem' }}>{percentage}%</span>
            </div>
            <div style={{ fontSize: '0.875rem', color: '#64748b' }}>
              {metrics.category || 'Unrated'} Status
            </div>
          </div>
        </div>
        <FaChevronDown
          style={{
            transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.2s',
            color: statusColor,
          }}
        />
      </div>

      {isExpanded && (
        <div style={{ padding: '1rem', borderTop: `1px solid ${statusBg}` }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
            {metrics.total_assignments !== undefined && (
              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8 }}>
                <div style={{ fontSize: '0.875rem', color: '#64748b' }}>Total Assignments</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
                  {metrics.total_assignments}
                </div>
                {metrics.days_since_last_assignment !== undefined && (
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                    Last: {metrics.days_since_last_assignment} days ago
                  </div>
                )}
              </div>
            )}

            {metrics.total_completions !== undefined && (
              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8 }}>
                <div style={{ fontSize: '0.875rem', color: '#64748b' }}>Completed Services</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
                  {metrics.total_completions}
                </div>
                {metrics.total_assignments && (
                  <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                    {Math.round((metrics.total_completions / metrics.total_assignments) * 100)}% completion rate
                  </div>
                )}
              </div>
            )}

            {metrics.avg_rating !== undefined && (
              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8 }}>
                <div style={{ fontSize: '0.875rem', color: '#64748b' }}>Avg Rating</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0f172a' }}>
                  {metrics.avg_rating.toFixed(1)}⭐
                </div>
              </div>
            )}

            {metrics.flags_count !== undefined && (
              <div style={{ background: '#f8fafc', padding: '0.75rem', borderRadius: 8 }}>
                <div style={{ fontSize: '0.875rem', color: '#64748b' }}>Active Flags</div>
                <div style={{ fontSize: '1.5rem', fontWeight: 700, color: metrics.flags_count > 0 ? '#dc2626' : '#059669' }}>
                  {metrics.flags_count}
                </div>
              </div>
            )}
          </div>

          {metrics.recent_activity && metrics.recent_activity.length > 0 && (
            <div style={{ marginTop: '1rem', paddingTop: '1rem', borderTop: '1px solid #e2e8f0' }}>
              <div style={{ fontWeight: 600, marginBottom: '0.75rem', color: '#0f172a' }}>Recent Activity</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {metrics.recent_activity.slice(0, 3).map((activity, i) => (
                  <div key={i} style={{ fontSize: '0.875rem', color: '#475569', padding: '0.5rem', background: '#f1f5f9', borderRadius: 6 }}>
                    <div style={{ fontWeight: 500 }}>{activity.type}</div>
                    <div style={{ fontSize: '0.75rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                      {new Date(activity.date).toLocaleDateString('en-PK')}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {onViewActivity && (
            <button
              onClick={onViewActivity}
              style={{
                width: '100%',
                marginTop: '1rem',
                padding: '0.75rem',
                background: statusColor,
                color: '#fff',
                border: 'none',
                borderRadius: 8,
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '0.875rem',
                transition: 'opacity 0.2s',
              }}
              onMouseEnter={(e) => (e.target.style.opacity = '0.9')}
              onMouseLeave={(e) => (e.target.style.opacity = '1')}
            >
              View Full Activity
            </button>
          )}
        </div>
      )}
    </div>
  );
}
