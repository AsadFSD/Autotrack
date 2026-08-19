import React, { useEffect, useState } from 'react';
import { emailAPI } from '../emailAPI';
import { useAuth } from '../../../hooks/useAuth';

const PREF_META_BY_ROLE = {
  OWNER: [
    { key: 'maintenance_reminders', label: 'Maintenance Reminders', desc: 'Email when a service is due or overdue', icon: '🔔' },
    { key: 'maintenance_responses', label: 'Maintenance Responses', desc: 'Response from service centers on your requests', icon: '💬' },
    { key: 'transfer_notifications', label: 'Transfer Notifications', desc: 'Updates on vehicle ownership transfers', icon: '🔄' },
    { key: 'service_confirmations', label: 'Service Confirmations', desc: 'Confirmation when a service is logged', icon: '✅' },
    { key: 'weekly_reports', label: 'Weekly Fleet Reports', desc: 'Sunday summary of your vehicles', icon: '📊' },
    { key: 'anomaly_alerts', label: 'Anomaly Alerts', desc: 'Immediate alert on detected issues', icon: '⚠️' },
    { key: 'nearby_suggestions', label: 'Nearby Center Suggestions', desc: 'Occasional recommendations near you', icon: '📍' },
  ],
  SERVICE_CENTER: [
    { key: 'maintenance_reminders', label: 'Maintenance Requests', desc: 'New maintenance requests routed to your center', icon: '🛠️' },
    { key: 'service_confirmations', label: 'Service Confirmation Emails', desc: 'Send customer confirmations after service logs', icon: '✅' },
    { key: 'new_booking_alerts', label: 'New Booking Alerts', desc: 'New incoming booking and scheduling requests', icon: '📥' },
    { key: 'branch_updates', label: 'Branch Updates', desc: 'Branch capacity and status alerts', icon: '📈' },
    { key: 'verification_queue', label: 'Verification Queue Updates', desc: 'Vehicle verification queue and assignment updates', icon: '🧾' },
    { key: 'member_performance', label: 'Team Performance Updates', desc: 'Technician/verifier performance and trust metrics', icon: '👥' },
    { key: 'weekly_reports', label: 'Weekly Activity Reports', desc: 'Weekly summary of center activity', icon: '📊' },
  ],
  ADMIN: [
    { key: 'service_confirmations', label: 'Critical Service Notifications', desc: 'High-priority service activity and failures', icon: '🚨' },
    { key: 'dispute_escalations', label: 'Dispute Escalations', desc: 'New or aging disputes requiring admin intervention', icon: '⚖️' },
    { key: 'system_alerts', label: 'System Health Alerts', desc: 'Background job failures, queue delays, and outages', icon: '🖥️' },
    { key: 'weekly_reports', label: 'Weekly Summary Reports', desc: 'Weekly compliance and system audit summary', icon: '📋' },
  ],
  SERVICE: [
    { key: 'maintenance_reminders', label: 'Maintenance Reminders', desc: 'Email when a service is due or overdue', icon: '🔔' },
    { key: 'service_confirmations', label: 'Service Confirmations', desc: 'Confirmation when a service is logged', icon: '✅' },
    { key: 'weekly_reports', label: 'Weekly Activity Reports', desc: 'Weekly summary of assigned work', icon: '📊' },
  ]
};

export default function EmailPreferences() {
  const { user } = useAuth();
  const role = String(user?.role || 'OWNER').toUpperCase();
  const prefMeta = PREF_META_BY_ROLE[role] || PREF_META_BY_ROLE.OWNER;
  const [prefs, setPrefs]     = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving]   = useState(false);
  const [msg, setMsg]         = useState('');
  const [logs, setLogs]       = useState([]);

  useEffect(() => {
    Promise.all([emailAPI.getPreferences(), emailAPI.getLogs({ limit: 10 })])
      .then(([p, l]) => { setPrefs(p || {}); setLogs(l.logs || []); })
      .finally(() => setLoading(false));
  }, []);

  const toggle = key => setPrefs(p => ({ ...p, [key]: !p[key] }));

  const save = async () => {
    setSaving(true);
    setMsg('');
    try {
      const updated = await emailAPI.updatePreferences(prefs);
      setPrefs(updated);
      setMsg('✅ Preferences saved!');
    } catch (e) { setMsg('❌ ' + e.message); }
    setSaving(false);
  };

  if (loading) return <div style={{ padding: '3rem', textAlign: 'center', color: '#94a3b8' }}>Loading…</div>;

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', paddingBottom: '2rem' }}>
      <h1 style={{ fontSize: '1.75rem', fontWeight: 800, margin: '0 0 6px' }}>📧 Email Preferences</h1>
      <p style={{ color: '#64748b', marginBottom: '1.5rem' }}>
        Control which email notifications you receive from AutoTrack for your {role.toLowerCase().replace('_', ' ')} role.
      </p>

      <div style={{ background: '#fff', borderRadius: 14, boxShadow: '0 2px 12px rgba(0,0,0,.08)', overflow: 'hidden', marginBottom: '1.5rem' }}>
        {prefMeta.map((p, i) => (
          <div key={p.key} style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '18px 24px', borderBottom: i < prefMeta.length - 1 ? '1px solid #f1f5f9' : 'none',
          }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: '#0f172a' }}>{p.icon} {p.label}</div>
              <div style={{ fontSize: 13, color: '#94a3b8', marginTop: 2 }}>{p.desc}</div>
            </div>
            <button
              onClick={() => toggle(p.key)}
              style={{
                width: 48, height: 28, borderRadius: 999, border: 'none', cursor: 'pointer',
                background: prefs[p.key] ? '#1e40af' : '#e2e8f0',
                position: 'relative', transition: 'background .2s', flexShrink: 0,
              }}
            >
              <span style={{
                position: 'absolute', top: 3, left: prefs[p.key] ? 23 : 3,
                width: 22, height: 22, borderRadius: '50%', background: '#fff',
                boxShadow: '0 1px 4px rgba(0,0,0,.2)', transition: 'left .2s',
              }} />
            </button>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        <button onClick={save} disabled={saving}
          style={{ background: 'linear-gradient(135deg,#1e40af,#7c3aed)', color: '#fff', border: 'none', padding: '12px 28px', borderRadius: 10, fontWeight: 700, cursor: saving ? 'not-allowed' : 'pointer', fontSize: 14 }}>
          {saving ? 'Saving…' : 'Save Preferences'}
        </button>
        {msg && <span style={{ color: msg.startsWith('✅') ? '#059669' : '#dc2626', fontWeight: 600, fontSize: 14 }}>{msg}</span>}
      </div>

      {logs.length > 0 && (
        <div style={{ marginTop: '2rem' }}>
          <h2 style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: 12 }}>Recent Emails Sent</h2>
          <div style={{ background: '#fff', borderRadius: 14, boxShadow: '0 2px 10px rgba(0,0,0,.07)', overflow: 'hidden' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr>{['Type','Recipient','Status','Sent At'].map(h =>
                  <th key={h} style={{ padding: '10px 16px', textAlign: 'left', background: '#f8fafc', color: '#64748b', fontWeight: 600, borderBottom: '1px solid #e2e8f0', fontSize: 11, textTransform: 'uppercase', letterSpacing: '.04em' }}>{h}</th>
                )}</tr>
              </thead>
              <tbody>
                {logs.map(l => (
                  <tr key={l.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '10px 16px', textTransform: 'capitalize' }}>{l.type.replace(/_/g,' ')}</td>
                    <td style={{ padding: '10px 16px', color: '#64748b' }}>{l.recipient}</td>
                    <td style={{ padding: '10px 16px' }}>
                      <span style={{ padding: '2px 10px', borderRadius: 999, fontSize: 11, fontWeight: 700,
                        background: l.status === 'sent' ? 'rgba(5,150,105,.1)' : l.status === 'failed' ? 'rgba(220,38,38,.1)' : '#f1f5f9',
                        color: l.status === 'sent' ? '#059669' : l.status === 'failed' ? '#dc2626' : '#64748b',
                      }}>{l.status}</span>
                    </td>
                    <td style={{ padding: '10px 16px', color: '#94a3b8' }}>{l.sent_at ? new Date(l.sent_at).toLocaleString('en-PK') : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
