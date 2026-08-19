import React from 'react';

const STAR = '★';
const SERVICE_ICONS = {
  'Oil Change':    '🛢️',
  'AC Repair':     '❄️',
  'Tyre Service':  '🔄',
  'Battery':       '🔋',
  'Engine Tune-up':'⚙️',
  'Brake Service': '🛑',
  'Diagnostics':   '💻',
  'Transmission':  '🔧',
  'Electrical':    '⚡',
  'Suspension':    '🚗',
  'Body Work':     '🎨',
  'Painting':      '🖌️',
  'Wheel Alignment':'⭕',
  'Full Service':  '✅',
  'Wash':          '🚿',
};

function Stars({ rating }) {
  return (
    <span style={{ color: '#f59e0b', fontSize: 14, letterSpacing: 1 }}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} style={{ opacity: i < Math.round(rating) ? 1 : 0.25 }}>{STAR}</span>
      ))}
    </span>
  );
}

export default function ServiceCenterCard({ center, isSelected, onSelect, onReview }) {
  const displayName = center.name || center.service_center_name || 'Service center';
  return (
    <div
      onClick={() => onSelect && onSelect(center)}
      style={{
        background: isSelected ? 'var(--bg-secondary)' : 'var(--surface)',
        border: isSelected ? '2px solid var(--accent)' : '1px solid var(--bg-secondary)',
        borderRadius: 14,
        padding: '16px 18px',
        cursor: 'pointer',
        transition: 'all .22s ease',
        boxShadow: isSelected ? 'var(--shadow-md)' : 'var(--shadow-sm)',
        transform: isSelected ? 'translateY(-2px)' : 'none',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--text-primary)' }}>{displayName}</div>
          <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 2 }}>📍 {center.city}{center.address ? ` · ${center.address}` : ''}</div>
        </div>
        {Number.isFinite(center.distance_km) && (
          <span style={{
            background: 'var(--bg-secondary)', color: 'var(--accent)', padding: '2px 10px',
            borderRadius: 999, fontSize: 12, fontWeight: 700, whiteSpace: 'nowrap',
          }}>
            {center.distance_km.toFixed(1)} km
          </span>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, flexWrap: 'wrap' }}>
        <Stars rating={Number(center.rating) || 0} />
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>
          {(Number(center.rating) || 0).toFixed(1)} ({center.total_reviews || 0})
        </span>
        <div style={{ marginLeft: 'auto', display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReview && onReview(center);
            }}
            style={{ border: '1px solid var(--accent)', background: 'transparent', color: 'var(--accent)', padding: '4px 10px', borderRadius: 999, fontSize: 12, cursor: 'pointer' }}
          >
            Review
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (typeof onSelect === 'function') {
                // allow caller to handle navigation if desired
                if (center.service_center_id || center.id || center.branch_id) {
                  // emit a special action via onSelect: { action: 'request', center }
                  onSelect({ action: 'request', center });
                }
              }
            }}
            style={{ border: '1px solid var(--accent)', background: 'var(--accent)', color: '#fff', padding: '4px 10px', borderRadius: 999, fontSize: 12, cursor: 'pointer' }}
          >
            Request
          </button>
        </div>
      </div>
      <div style={{ marginBottom: 8, fontSize: 12, color: 'var(--text-secondary)' }}>
        Availability: <strong>{center.availability_status || 'open'}</strong> · Wait: {center.estimated_wait_time || 'Not available'} · Next slot: {center.next_available_slot ? new Date(center.next_available_slot).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : 'Not available'}
      </div>
      {(Array.isArray(center.specialties) && center.specialties.length > 0) && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
          {center.specialties.slice(0, 3).map((specialty) => (
            <span key={specialty} style={{ background: 'rgba(59,130,246,0.12)', color: 'var(--accent)', padding: '2px 8px', borderRadius: 999, fontSize: 11, fontWeight: 600 }}>
              {specialty}
            </span>
          ))}
        </div>
      )}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {(center.services_supported || center.services || []).slice(0, 6).map(s => (
          <span key={s} style={{
            background: 'var(--bg-secondary)', color: 'var(--text-secondary)', padding: '2px 8px',
            borderRadius: 999, fontSize: 11, fontWeight: 500,
          }}>
            {SERVICE_ICONS[s] || '🔧'} {s}
          </span>
        ))}
        {(center.services_supported || center.services || []).length > 6 && (
          <span style={{ background: 'var(--bg-secondary)', color: 'var(--muted)', padding: '2px 8px', borderRadius: 999, fontSize: 11 }}>
            +{(center.services_supported || center.services || []).length - 6} more
          </span>
        )}
      </div>

      {center.phone && (
        <div style={{ marginTop: 8, fontSize: 12, color: 'var(--muted)' }}>
          📞 <a href={`tel:${center.phone}`} style={{ color: 'var(--accent)' }}>{center.phone}</a>
        </div>
      )}
    </div>
  );
}
