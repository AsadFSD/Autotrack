import React, { useState } from 'react';
import { serviceCentersAPI } from '../serviceCentersAPI';

const CITIES = ['Karachi','Lahore','Islamabad','Rawalpindi','Faisalabad','Multan','Peshawar','Quetta'];

const SERVICES = [
  'petrol','diesel','ev','car paint','body work','ac repair','diagnostics',
  'engine tune-up','oil change','brake service','transmission','electrical',
  'wheel alignment','full service','wash',
];

const inp = {
  width:'100%', padding:'9px 12px', borderRadius:8,
  border:'1.5px solid #e2e8f0', fontSize:13, background:'#fff',
  outline:'none', boxSizing:'border-box', color:'#0f172a',
};

export default function ServiceCenterLocationPopup({ onClose, onSaved, existingCenter }) {
  const isUpdate = Boolean(existingCenter?.id);
  const [form, setForm] = useState({
    name:      existingCenter?.name      || '',
    city:      existingCenter?.city      || '',
    address:   existingCenter?.address   || '',
    phone:     existingCenter?.phone     || '',
    latitude:  existingCenter?.latitude  || '',
    longitude: existingCenter?.longitude || '',
    services:  existingCenter?.services  || [],
  });
  const [loading,    setLoading]    = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [error,      setError]      = useState('');

  const set = (e) => setForm(f => ({ ...f, [e.target.name]: e.target.value }));

  function toggleSvc(s) {
    setForm(f => ({
      ...f,
      services: f.services.includes(s) ? f.services.filter(x => x !== s) : [...f.services, s],
    }));
  }

  function detectLocation() {
    if (!navigator.geolocation) { setError('Geolocation not supported in your browser.'); return; }
    setLocLoading(true); setError('');
    navigator.geolocation.getCurrentPosition(
      pos => {
        setForm(f => ({ ...f, latitude: pos.coords.latitude.toFixed(6), longitude: pos.coords.longitude.toFixed(6) }));
        setLocLoading(false);
      },
      () => { setError('Could not get location. Enter coordinates manually.'); setLocLoading(false); },
      { timeout: 8000 }
    );
  }

  async function submit(e) {
    e.preventDefault();
    const latitudeValue = form.latitude === '' ? NaN : Number(form.latitude);
    const longitudeValue = form.longitude === '' ? NaN : Number(form.longitude);
    if (!form.name.trim()) { setError('Center name is required.'); return; }
    if (!form.city)        { setError('Please select your city.'); return; }
    if (!Number.isFinite(latitudeValue) || !Number.isFinite(longitudeValue)) {
      setError('Location coordinates are required so customers can find you on the map.');
      return;
    }
    setLoading(true); setError('');
    try {
      const payload = { ...form, latitude: latitudeValue, longitude: longitudeValue };
      const center = isUpdate ? await serviceCentersAPI.updateMine(payload) : await serviceCentersAPI.createMine(payload);
      onSaved(center);
    } catch (err) {
      if (err.response?.status === 409 && err.response?.data?.center) { onSaved(err.response.data.center); return; }
      setError(err.response?.data?.message || 'Failed to save. Please try again.');
      setLoading(false);
    }
  }

  return (
    <div style={{ position:'fixed', inset:0, background:'rgba(0,0,0,.55)', display:'flex', alignItems:'center', justifyContent:'center', zIndex:9999, padding:'1rem' }}>
      <div style={{ background:'#fff', borderRadius:18, width:'100%', maxWidth:540, maxHeight:'92vh', overflowY:'auto', boxShadow:'0 24px 80px rgba(0,0,0,.22)', animation:'slideUp 320ms cubic-bezier(.2,.9,.3,1)' }}>

        <div style={{ background:'linear-gradient(135deg,#1e40af,#7c3aed)', padding:'24px 28px', borderRadius:'18px 18px 0 0' }}>
          <div style={{ display:'flex', justifyContent:'space-between', alignItems:'flex-start' }}>
            <div>
              <h2 style={{ margin:0, color:'#fff', fontSize:'1.2rem', fontWeight:800 }}>
                📍 {isUpdate ? 'Update Your Service Center' : 'Set Up Your Service Center'}
              </h2>
              <p style={{ margin:'6px 0 0', color:'rgba(255,255,255,.8)', fontSize:13 }}>
                Add your location so customers can find you on the map.
              </p>
            </div>
            <button onClick={onClose} style={{ background:'rgba(255,255,255,.2)', border:'none', color:'#fff', borderRadius:8, width:32, height:32, cursor:'pointer', fontSize:16, display:'flex', alignItems:'center', justifyContent:'center', flexShrink:0 }}>✕</button>
          </div>
        </div>

        <form onSubmit={submit} style={{ padding:'24px 28px' }}>
          {error && <div style={{ background:'rgba(220,38,38,.08)', border:'1px solid rgba(220,38,38,.2)', color:'#dc2626', padding:'10px 14px', borderRadius:8, marginBottom:16, fontSize:13, fontWeight:500 }}>{error}</div>}

          <div style={{ marginBottom:14 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:5 }}>Center Name <span style={{ color:'#dc2626' }}>*</span></label>
            <input name="name" value={form.name} onChange={set} placeholder="e.g. Prime Auto Workshop" style={inp} />
          </div>

          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:12, marginBottom:14 }}>
            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:5 }}>City <span style={{ color:'#dc2626' }}>*</span></label>
              <select name="city" value={form.city} onChange={set} style={inp}>
                <option value="">Select city…</option>
                {CITIES.map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:5 }}>Phone</label>
              <input name="phone" value={form.phone} onChange={set} placeholder="042-35762001" style={inp} />
            </div>
          </div>

          <div style={{ marginBottom:14 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:5 }}>Street Address</label>
            <input name="address" value={form.address} onChange={set} placeholder="e.g. Shop 5, Main Boulevard, Gulberg" style={inp} />
          </div>

          <div style={{ marginBottom:14 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:8 }}>Location <span style={{ color:'#dc2626' }}>*</span></label>
            <button type="button" onClick={detectLocation} disabled={locLoading} style={{ width:'100%', padding:'10px 16px', background: locLoading ? '#e2e8f0' : 'rgba(30,64,175,.08)', border:'1.5px dashed #1e40af', borderRadius:8, cursor: locLoading ? 'not-allowed' : 'pointer', color:'#1e40af', fontWeight:700, fontSize:13, marginBottom:10 }}>
              {locLoading ? '⏳ Detecting…' : '📍 Use My Current Location'}
            </button>
            <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10 }}>
              <div>
                <label style={{ display:'block', fontSize:11, color:'#6b7280', marginBottom:4 }}>Latitude</label>
                <input name="latitude" type="number" step="any" value={form.latitude} onChange={set} placeholder="e.g. 31.5100" style={inp} />
              </div>
              <div>
                <label style={{ display:'block', fontSize:11, color:'#6b7280', marginBottom:4 }}>Longitude</label>
                <input name="longitude" type="number" step="any" value={form.longitude} onChange={set} placeholder="e.g. 74.3350" style={inp} />
              </div>
            </div>
            {form.latitude && form.longitude && (
              <p style={{ margin:'6px 0 0', fontSize:11, color:'#059669', fontWeight:600 }}>
                ✅ Location set: {parseFloat(form.latitude).toFixed(4)}, {parseFloat(form.longitude).toFixed(4)}
              </p>
            )}
          </div>

          <div style={{ marginBottom:20 }}>
            <label style={{ display:'block', fontSize:13, fontWeight:600, color:'#374151', marginBottom:8 }}>Services Offered</label>
            <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
              {SERVICES.map(s => (
                <button key={s} type="button" onClick={() => toggleSvc(s)} style={{ padding:'4px 10px', borderRadius:999, fontSize:12, fontWeight:600, border:`1.5px solid ${form.services.includes(s) ? '#1e40af' : '#e2e8f0'}`, background: form.services.includes(s) ? '#eff6ff' : '#f8fafc', color: form.services.includes(s) ? '#1e40af' : '#64748b', cursor:'pointer' }}>{s}</button>
              ))}
            </div>
          </div>

          <div style={{ display:'flex', gap:10 }}>
            <button type="button" onClick={onClose} style={{ flex:1, padding:'11px', borderRadius:10, border:'1.5px solid #e2e8f0', background:'#f8fafc', color:'#64748b', fontWeight:600, cursor:'pointer', fontSize:14 }}>
              Remind Me Later
            </button>
            <button type="submit" disabled={loading} style={{ flex:2, padding:'11px', borderRadius:10, border:'none', background: loading ? '#94a3b8' : 'linear-gradient(135deg,#1e40af,#7c3aed)', color:'#fff', fontWeight:700, cursor: loading ? 'not-allowed' : 'pointer', fontSize:14 }}>
              {loading ? 'Saving…' : isUpdate ? '✅ Update Location' : '📍 Save & Go Live'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
