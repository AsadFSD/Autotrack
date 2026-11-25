import React, { useEffect, useState } from 'react';
import { emailAPI } from '../emailAPI';
import { useAuth } from '../../../hooks/useAuth';
import { FaBell, FaCheck, FaSpinner, FaHistory, FaCheckCircle, FaExclamationTriangle } from 'react-icons/fa';

export const PREF_META_BY_ROLE = {
  OWNER: [
    { key: 'maintenance_reminders', label: 'Service Reminders', desc: 'Email when a service is due or overdue for your garage vehicles' },
    { key: 'maintenance_responses', label: 'Workshop Responses', desc: 'Updates from repair shops on your appointment requests' },
    { key: 'transfer_notifications', label: 'Ownership Transfers', desc: 'Alerts when a vehicle title handover is initiated or completed' },
    { key: 'service_confirmations', label: 'Service Receipts & Confirmations', desc: 'Confirmation invoice when a mechanic logs completed work' },
    { key: 'weekly_reports', label: 'Weekly Car Summary', desc: 'Sunday summary of your vehicles and upcoming maintenance' },
    { key: 'anomaly_alerts', label: 'Urgent Alerts', desc: 'Immediate notification if any mileage or inspection issue is detected' },
    { key: 'nearby_suggestions', label: 'Recommended Repair Shops', desc: 'Helpful recommendations for verified mechanics near your location' },
  ],
  SERVICE_CENTER: [
    { key: 'maintenance_reminders', label: 'Maintenance Requests', desc: 'New maintenance requests routed to your service center' },
    { key: 'service_confirmations', label: 'Service Confirmation Emails', desc: 'Send customer confirmations after service logs' },
    { key: 'new_booking_alerts', label: 'New Booking Alerts', desc: 'New incoming booking and intake scheduling requests' },
    { key: 'branch_updates', label: 'Branch Updates', desc: 'Branch capacity and status alerts' },
    { key: 'member_performance', label: 'Team Performance Updates', desc: 'Technician assignment and performance updates' },
    { key: 'weekly_reports', label: 'Weekly Activity Reports', desc: 'Weekly summary of service center activity and volume' },
  ],
  ADMIN: [
    { key: 'service_confirmations', label: 'Critical Service Notifications', desc: 'High-priority service activity and failures' },
    { key: 'system_alerts', label: 'System Health Alerts', desc: 'Background job failures, queue delays, and outages' },
    { key: 'weekly_reports', label: 'Weekly Summary Reports', desc: 'Weekly compliance and system audit summary' },
  ]
};

export default function EmailPreferences({ isEmbedded = false }) {
  const { user } = useAuth();
  const role = String(user?.role || 'OWNER').toUpperCase();
  const prefMeta = PREF_META_BY_ROLE[role] || PREF_META_BY_ROLE.OWNER;
  const [prefs, setPrefs] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    let isMounted = true;
    Promise.all([
      emailAPI.getPreferences().catch(() => ({})),
      emailAPI.getLogs({ limit: 10 }).catch(() => ({ logs: [] }))
    ])
      .then(([p, l]) => {
        if (!isMounted) return;
        setPrefs(p || {});
        setLogs(l?.logs || []);
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const toggle = async (key) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    setFeedback({ type: '', text: '' });
    try {
      await emailAPI.updatePreferences(updated);
      setFeedback({ type: 'success', text: 'Preference updated & saved to your account.' });
    } catch {
      setFeedback({ type: 'error', text: 'Failed to update setting. Please try saving manually.' });
    }
  };

  const handleSaveAll = async () => {
    setSaving(true);
    setFeedback({ type: '', text: '' });
    try {
      const updated = await emailAPI.updatePreferences(prefs);
      if (updated) setPrefs(updated);
      setFeedback({ type: 'success', text: 'All email alert preferences saved successfully to database.' });
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.message || err.message || 'Failed to save email preferences.' });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-400">
        <FaSpinner className="w-6 h-6 animate-spin text-blue-600" />
        <span className="text-xs font-semibold">Loading email preferences from server...</span>
      </div>
    );
  }

  const containerClasses = isEmbedded
    ? 'space-y-6'
    : 'max-w-4xl mx-auto space-y-6 pb-12';

  return (
    <div className={containerClasses}>
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FaBell className="text-blue-600" />
              <span>Email Alerts & Automated Dispatch Notifications</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Choose which automated alerts AutoTrack dispatches to your registered email ({user?.email || 'account'}).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full text-[11px] font-extrabold bg-blue-50 text-blue-700 border border-blue-200 self-start sm:self-auto">
            Role: {role.replace('_', ' ')}
          </span>
        </div>
      </div>

      {feedback.text && (
        <div className={`p-3.5 rounded-xl border text-xs font-semibold flex items-center gap-2 animate-fadeIn ${feedback.type === 'success'
            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
            : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}>
          {feedback.type === 'success' ? (
            <FaCheckCircle className="text-emerald-600 shrink-0" />
          ) : (
            <FaExclamationTriangle className="text-rose-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {prefMeta.map((p) => {
          const isChecked = Boolean(prefs[p.key]);
          return (
            <div
              key={p.key}
              onClick={() => toggle(p.key)}
              className={`p-4 rounded-2xl border transition-all cursor-pointer flex items-start justify-between gap-4 select-none ${isChecked
                  ? 'bg-blue-50/50 border-blue-300 ring-2 ring-blue-500/10 shadow-2xs'
                  : 'bg-slate-50/60 border-slate-200 hover:bg-slate-100/70 text-slate-600'
                }`}
            >
              <div className="space-y-1 pr-2">
                <h3 className={`text-xs font-bold ${isChecked ? 'text-blue-950 font-extrabold' : 'text-slate-800'}`}>
                  {p.label}
                </h3>
                <p className="text-[11px] text-slate-500 leading-relaxed">
                  {p.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(p.key);
                }}
                className={`w-11 h-6 rounded-full transition-colors relative shrink-0 cursor-pointer ${isChecked ? 'bg-blue-600' : 'bg-slate-300'
                  }`}
              >
                <span
                  className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-xs transition-transform transform ${isChecked ? 'translate-x-5' : 'translate-x-0'
                    }`}
                />
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <p className="text-[11px] text-slate-400">
          Preferences are automatically synchronized with our secure SMTP email dispatcher.
        </p>

        <button
          type="button"
          onClick={handleSaveAll}
          disabled={saving}
          className="px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
        >
          {saving ? (
            <>
              <FaSpinner className="w-3.5 h-3.5 animate-spin" />
              <span>Saving to Server...</span>
            </>
          ) : (
            <>
              <FaCheck className="w-3.5 h-3.5" />
              <span>Save Email Preferences</span>
            </>
          )}
        </button>
      </div>

      {logs.length > 0 && (
        <div className="mt-6 pt-6 border-t border-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FaHistory className="text-slate-400" />
              <span>Recent Dispatched Notifications</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-mono">Last {logs.length} logged emails</span>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl overflow-hidden divide-y divide-slate-200">
            {logs.slice(0, 5).map((l) => (
              <div key={l.id} className="p-3 text-xs flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="font-bold text-slate-900 block truncate capitalize">
                    {String(l.type || 'Notification').replace(/_/g, ' ')}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">
                    To: {l.recipient}
                  </span>
                </div>
                <div className="text-right shrink-0">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${l.status === 'sent'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                    }`}>
                    {l.status}
                  </span>
                  <span className="block text-[10px] text-slate-400 mt-0.5">
                    {l.sent_at ? new Date(l.sent_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
