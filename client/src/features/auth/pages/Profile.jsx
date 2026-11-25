import React, { useEffect, useState, useCallback, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate, Link, useSearchParams } from 'react-router-dom';
import {
  FaUser,
  FaSave,
  FaEnvelope,
  FaPhone,
  FaWrench,
  FaMapMarkerAlt,
  FaClock,
  FaShieldAlt,
  FaCheckCircle,
  FaExclamationTriangle,
  FaSpinner,
  FaUsers,
  FaTrash,
  FaEdit,
  FaCrosshairs,
  FaEye,
  FaBell,
  FaRedoAlt,
  FaBuilding,
  FaCheck,
  FaTimes,
  FaPlus,
  FaUserCheck,
  FaExternalLinkAlt
} from 'react-icons/fa';
import axiosInstance from '../../../services/axiosInstance';
import { authAPI } from '../authAPI';
import { loginSuccess } from '../authSlice';
import { useAuth } from '../../../hooks/useAuth';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { techniciansAPI } from '../../servicecenters/techniciansAPI';
import { emailAPI } from '../../email/emailAPI';
import EmailPreferences from '../../email/pages/EmailPreferences';
import MapModal from '../../servicecenters/components/MapModal';
import { getFullName } from '../../../utils/nameUtils';

export default function Profile() {
  const { user } = useAuth();
  const normalizedRole = String(user?.role || '').toUpperCase();
  const isServiceCenter = normalizedRole === 'SERVICE_CENTER' || normalizedRole === 'ADMIN';
  const isWorkshopRole = normalizedRole === 'SERVICE_CENTER';
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(user || null);
  const [loading, setLoading] = useState(false);
  const [savingAll, setSavingAll] = useState(false);
  const [savingCenter, setSavingCenter] = useState(false);
  const [savingPersonal, setSavingPersonal] = useState(false);
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [searchParams] = useSearchParams();
  const urlTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState(urlTab || (normalizedRole === 'SERVICE_CENTER' ? 'workshop' : 'personal'));

  const hasSetInitialTab = useRef(false);
  useEffect(() => {
    if (urlTab) {
      setActiveTab(urlTab);
    } else if (!hasSetInitialTab.current && normalizedRole === 'SERVICE_CENTER') {
      hasSetInitialTab.current = true;
      setActiveTab('workshop');
    }
  }, [urlTab, normalizedRole]);

  const [serviceCenter, setServiceCenter] = useState(null);
  const [centerLoading, setCenterLoading] = useState(false);
  const [mapModalOpen, setMapModalOpen] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [centerFormData, setCenterFormData] = useState({
    name: '',
    address: '',
    city: '',
    phone: '',
    latitude: '',
    longitude: '',
    opening_time: '08:00',
    closing_time: '18:00',
    is_open: true,
  });

  const [emailPrefs, setEmailPrefs] = useState({
    transfer_requests: true,
    maintenance_due: true,
    service_updates: true,
    weekly_reports: false,
    security_alerts: true,
  });
  const [prefsLoading, setPrefsLoading] = useState(false);

  const [technicians, setTechnicians] = useState([]);
  const [techLoading, setTechLoading] = useState(false);
  const [newTech, setNewTech] = useState({
    name: '',
    role: 'Master Mechanic (Engine & Transmission)',
    phone: '',
    status: 'active',
  });
  const [techMessage, setTechMessage] = useState('');
  const [techError, setTechError] = useState('');

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const [editingUserId, setEditingUserId] = useState(null);
  const [editingUserFirstName, setEditingUserFirstName] = useState('');
  const [editingUserLastName, setEditingUserLastName] = useState('');
  const [editingUserRole, setEditingUserRole] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      setLoading(true);
      try {
        const res = await authAPI.getProfile();
        if (!mounted) return;
        if (res.user) {
          setProfile(res.user);
          if (res.user.email_prefs) {
            setEmailPrefs(res.user.email_prefs);
          }
        }
      } catch (err) {
        console.error('Failed to load profile:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    }

    load();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadPrefs() {
      try {
        const prefs = await emailAPI.getPreferences();
        if (mounted && prefs) {
          setEmailPrefs((prev) => ({ ...prev, ...prefs }));
        }
      } catch (err) {
        console.warn('Could not load email preferences:', err);
      }
    }
    loadPrefs();
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    let mounted = true;
    async function loadUsers() {
      if (normalizedRole !== 'ADMIN') return;
      setUsersLoading(true);
      try {
        const r = await axiosInstance.get('/users');
        if (!mounted) return;
        setUsers(r.data.users || []);
      } catch (err) {
        console.error('Failed to load users:', err);
      } finally {
        if (mounted) setUsersLoading(false);
      }
    }

    if (user && normalizedRole === 'ADMIN') {
      loadUsers();
    }
    return () => { mounted = false; };
  }, [user, normalizedRole]);

  useEffect(() => {
    let mounted = true;
    async function loadServiceCenter() {
      setCenterLoading(true);
      try {
        const data = await serviceCentersAPI.getMine();
        if (!mounted) return;
        if (data) {
          setServiceCenter(data);
          const parsedLat = data.latitude === null || data.latitude === undefined || data.latitude === ''
            ? ''
            : Number(data.latitude);
          const parsedLng = data.longitude === null || data.longitude === undefined || data.longitude === ''
            ? ''
            : Number(data.longitude);
          setCenterFormData({
            name: data.name || '',
            address: data.address || '',
            city: data.city || '',
            phone: data.phone || '',
            latitude: Number.isFinite(parsedLat) ? parsedLat : '',
            longitude: Number.isFinite(parsedLng) ? parsedLng : '',
            opening_time: data.opening_time ? data.opening_time.substring(0, 5) : '08:00',
            closing_time: data.closing_time ? data.closing_time.substring(0, 5) : '18:00',
            is_open: data.is_open !== false,
          });
        }
      } catch (err) {
        console.warn('No existing service center or failed to load:', err);
      } finally {
        if (mounted) setCenterLoading(false);
      }
    }

    if (user && ['SERVICE_CENTER', 'ADMIN'].includes(normalizedRole)) {
      loadServiceCenter();
    }
    return () => { mounted = false; };
  }, [user, normalizedRole]);

  const loadTechnicians = useCallback(async () => {
    setTechLoading(true);
    try {
      const list = await techniciansAPI.getTechnicians();
      setTechnicians(list);
    } catch (err) {
      console.error('Failed to load workshop technicians:', err);
    } finally {
      setTechLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isWorkshopRole) {
      loadTechnicians();
    }
  }, [isWorkshopRole, loadTechnicians]);

  const handleAddTechnician = async (e) => {
    if (e) e.preventDefault();
    if (!newTech.name.trim()) {
      setTechError('Technician name is required');
      return;
    }
    setTechError('');
    setTechMessage('');
    try {
      await techniciansAPI.addTechnician({
        name: newTech.name.trim(),
        role: newTech.role.trim() || 'General Technician',
        phone: newTech.phone.trim(),
        status: newTech.status || 'active',
      });
      setNewTech({
        name: '',
        role: 'Master Mechanic (Engine & Transmission)',
        phone: '',
        status: 'active',
      });
      await loadTechnicians();
      setTechMessage('Technician added to workshop roster successfully!');
      setTimeout(() => setTechMessage(''), 4000);
    } catch (err) {
      setTechError(err.message || 'Failed to add technician');
    }
  };

  const handleDeleteTechnician = async (id) => {
    try {
      await techniciansAPI.deleteTechnician(id);
      await loadTechnicians();
      setTechMessage('Technician removed from roster');
      setTimeout(() => setTechMessage(''), 3000);
    } catch {
      setTechError('Failed to remove technician');
    }
  };

  const handleToggleTechStatus = async (tech) => {
    try {
      const updatedStatus = tech.status === 'active' ? 'inactive' : 'active';
      await techniciansAPI.updateTechnician(tech.id, { status: updatedStatus });
      await loadTechnicians();
    } catch (err) {
      console.error('Failed to toggle status:', err);
    }
  };

  const handleClearTechs = async () => {
    try {
      techniciansAPI.resetDefaults();
      await loadTechnicians();
      setTechMessage('Workshop technicians roster cleared');
      setTimeout(() => setTechMessage(''), 3000);
    } catch (err) {
      console.error(err);
    }
  };

  const showToast = (text, type = 'success') => {
    setFeedback({ type, text });
    setTimeout(() => {
      setFeedback({ type: '', text: '' });
    }, 5000);
  };

  const handleSaveWorkshop = async (e) => {
    if (e) e.preventDefault();
    if (!centerFormData.name?.trim()) {
      showToast('Workshop center name is required', 'error');
      return;
    }

    const latVal = centerFormData.latitude === '' || centerFormData.latitude === null || centerFormData.latitude === undefined
      ? null
      : Number(centerFormData.latitude);
    const lngVal = centerFormData.longitude === '' || centerFormData.longitude === null || centerFormData.longitude === undefined
      ? null
      : Number(centerFormData.longitude);

    if (latVal !== null && (!Number.isFinite(latVal) || latVal < -90 || latVal > 90)) {
      showToast('Latitude must be a valid coordinate between -90 and 90', 'error');
      return;
    }
    if (lngVal !== null && (!Number.isFinite(lngVal) || lngVal < -180 || lngVal > 180)) {
      showToast('Longitude must be a valid coordinate between -180 and 180', 'error');
      return;
    }

    setSavingCenter(true);
    setFeedback({ type: '', text: '' });

    try {
      const scPayload = {
        name: centerFormData.name.trim(),
        phone: centerFormData.phone?.trim() || null,
        address: centerFormData.address?.trim() || null,
        city: centerFormData.city?.trim() || null,
        latitude: latVal,
        longitude: lngVal,
        opening_time: centerFormData.opening_time ? (centerFormData.opening_time.length === 5 ? centerFormData.opening_time + ':00' : centerFormData.opening_time) : '08:00:00',
        closing_time: centerFormData.closing_time ? (centerFormData.closing_time.length === 5 ? centerFormData.closing_time + ':00' : centerFormData.closing_time) : '18:00:00',
        is_open: centerFormData.is_open !== false,
      };

      const updatedSC = serviceCenter
        ? await serviceCentersAPI.updateMine(scPayload)
        : await serviceCentersAPI.createMine(scPayload);

      if (updatedSC) {
        setServiceCenter(updatedSC);
        setCenterFormData((prev) => ({
          ...prev,
          name: updatedSC.name || prev.name,
          phone: updatedSC.phone || prev.phone,
          address: updatedSC.address || prev.address,
          city: updatedSC.city || prev.city,
          latitude: updatedSC.latitude !== null && updatedSC.latitude !== undefined ? Number(updatedSC.latitude) : prev.latitude,
          longitude: updatedSC.longitude !== null && updatedSC.longitude !== undefined ? Number(updatedSC.longitude) : prev.longitude,
          opening_time: updatedSC.opening_time ? updatedSC.opening_time.substring(0, 5) : prev.opening_time,
          closing_time: updatedSC.closing_time ? updatedSC.closing_time.substring(0, 5) : prev.closing_time,
          is_open: updatedSC.is_open !== false,
        }));
      }

      showToast('Workshop profile and GPS coordinates saved successfully!', 'success');
    } catch (err) {
      console.error('Failed to update workshop details:', err);
      showToast(err.response?.data?.message || err.message || 'Failed to update workshop details', 'error');
    } finally {
      setSavingCenter(false);
    }
  };

  const handleSavePersonal = async (e) => {
    if (e) e.preventDefault();
    setSavingPersonal(true);
    setFeedback({ type: '', text: '' });
    try {
      const fName = profile?.first_name?.trim() || profile?.name?.trim()?.split(' ')[0] || profile?.username || 'Member';
      const lName = profile?.last_name?.trim() || (profile?.name?.trim()?.split(' ').slice(1).join(' ')) || '';
      const payload = {
        first_name: fName,
        last_name: lName,
        username: profile?.username || '',
        phone: profile?.phone || '',
        email_prefs: emailPrefs,
      };
      const res = await axiosInstance.put('/users/me', payload);
      const updatedUser = res.data.user || res.data;
      dispatch(loginSuccess({ user: updatedUser }));
      setProfile(updatedUser);
      if (emailPrefs) {
        await emailAPI.updatePreferences(emailPrefs).catch(() => null);
      }
      showToast('Personal profile updated successfully!', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update personal details', 'error');
    } finally {
      setSavingPersonal(false);
    }
  };

  const handleSaveEverything = async (e) => {
    if (e) e.preventDefault();
    setSavingAll(true);
    setFeedback({ type: '', text: '' });

    const errors = [];
    const successes = [];

    try {
      const fName = profile?.first_name?.trim() || profile?.name?.trim()?.split(' ')[0] || profile?.username || 'Member';
      const lName = profile?.last_name?.trim() || (profile?.name?.trim()?.split(' ').slice(1).join(' ')) || '';
      const payload = {
        first_name: fName,
        last_name: lName,
        username: profile?.username || '',
        phone: profile?.phone || '',
        email_prefs: emailPrefs,
      };
      const res = await axiosInstance.put('/users/me', payload);
      const updatedUser = res.data.user || res.data;
      dispatch(loginSuccess({ user: updatedUser }));
      setProfile(updatedUser);
      successes.push('Personal Profile');
    } catch (err) {
      errors.push(err.response?.data?.message || 'Failed to update personal profile');
    }

    try {
      if (emailPrefs) {
        await emailAPI.updatePreferences(emailPrefs);
      }
    } catch (err) {
      console.warn('Email preference update note:', err);
    }

    if (['SERVICE_CENTER', 'ADMIN'].includes(normalizedRole) && (centerFormData.name?.trim() || serviceCenter)) {
      try {
        const latitudeVal = centerFormData.latitude === '' || centerFormData.latitude === null ? null : Number(centerFormData.latitude);
        const longitudeVal = centerFormData.longitude === '' || centerFormData.longitude === null ? null : Number(centerFormData.longitude);

        if (latitudeVal !== null && (!Number.isFinite(latitudeVal) || latitudeVal < -90 || latitudeVal > 90)) {
          errors.push('Latitude must be a valid coordinate between -90 and 90');
        } else if (longitudeVal !== null && (!Number.isFinite(longitudeVal) || longitudeVal < -180 || longitudeVal > 180)) {
          errors.push('Longitude must be a valid coordinate between -180 and 180');
        } else {
          const scPayload = {
            name: centerFormData.name.trim(),
            phone: centerFormData.phone?.trim() || null,
            address: centerFormData.address?.trim() || null,
            city: centerFormData.city?.trim() || null,
            latitude: latitudeVal,
            longitude: longitudeVal,
            opening_time: centerFormData.opening_time ? (centerFormData.opening_time.length === 5 ? centerFormData.opening_time + ':00' : centerFormData.opening_time) : '08:00:00',
            closing_time: centerFormData.closing_time ? (centerFormData.closing_time.length === 5 ? centerFormData.closing_time + ':00' : centerFormData.closing_time) : '18:00:00',
            is_open: centerFormData.is_open !== false,
          };
          const updatedSC = serviceCenter
            ? await serviceCentersAPI.updateMine(scPayload)
            : await serviceCentersAPI.createMine(scPayload);
          if (updatedSC) {
            setServiceCenter(updatedSC);
            setCenterFormData((prev) => ({
              ...prev,
              name: updatedSC.name || prev.name,
              phone: updatedSC.phone || prev.phone,
              address: updatedSC.address || prev.address,
              city: updatedSC.city || prev.city,
              latitude: updatedSC.latitude !== null && updatedSC.latitude !== undefined ? Number(updatedSC.latitude) : prev.latitude,
              longitude: updatedSC.longitude !== null && updatedSC.longitude !== undefined ? Number(updatedSC.longitude) : prev.longitude,
              opening_time: updatedSC.opening_time ? updatedSC.opening_time.substring(0, 5) : prev.opening_time,
              closing_time: updatedSC.closing_time ? updatedSC.closing_time.substring(0, 5) : prev.closing_time,
              is_open: updatedSC.is_open !== false,
            }));
          }
          successes.push('Workshop Configurations');
        }
      } catch (err) {
        errors.push(err.response?.data?.message || 'Failed to update service center');
      }
    }

    setSavingAll(false);

    if (errors.length > 0) {
      showToast(errors.join('. '), 'error');
    } else {
      showToast(`Saved everything successfully (${successes.join(', ')})`, 'success');
    }
  };

  const handleCenterInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setCenterFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox'
        ? checked
        : (name === 'latitude' || name === 'longitude')
          ? value === ''
            ? ''
            : value
          : value,
    }));
  };

  const handleGetLocation = () => {
    setGeoLoading(true);
    setFeedback({ type: '', text: '' });

    if (!navigator.geolocation) {
      showToast('Geolocation is not supported by your browser', 'error');
      setGeoLoading(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const { latitude, longitude } = position.coords;
        setCenterFormData((prev) => ({
          ...prev,
          latitude: parseFloat(latitude.toFixed(6)),
          longitude: parseFloat(longitude.toFixed(6)),
        }));
        showToast(`Precision location detected: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, 'success');
        setGeoLoading(false);
      },
      (error) => {
        let errorMsg = 'Unable to retrieve location coordinates';
        if (error.code === error.PERMISSION_DENIED) {
          errorMsg = 'Location permission denied by browser settings';
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          errorMsg = 'Location sensor unavailable';
        } else if (error.code === error.TIMEOUT) {
          errorMsg = 'Location request timed out';
        }
        showToast(errorMsg, 'error');
        setGeoLoading(false);
      },
      { timeout: 12000, enableHighAccuracy: true }
    );
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Are you sure you want to deactivate and remove this user account?')) return;
    try {
      await axiosInstance.delete(`/users/${id}`);
      setUsers((prev) => prev.filter((u) => u.id !== id));
      showToast('User account successfully deleted', 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to delete user', 'error');
    }
  };

  const handleToggleUserStatus = async (id) => {
    try {
      const res = await axiosInstance.patch(`/admin/users/${id}/toggle-status`);
      const updated = res.data.user;
      setUsers((prev) => prev.map((u) => (u.id === id ? { ...u, is_active: updated ? updated.is_active : !u.is_active } : u)));
      showToast('User status updated', 'success');
    } catch (err) {
      showToast('Failed to toggle user status', 'error');
    }
  };

  const filteredUsers = users.filter((u) => {
    if (u.email === profile?.email) return false;
    if (!userSearch.trim()) return true;
    const q = userSearch.toLowerCase();
    const name = `${u.first_name || ''} ${u.last_name || ''}`.toLowerCase();
    const email = (u.email || '').toLowerCase();
    const role = (u.role || '').toLowerCase();
    return name.includes(q) || email.includes(q) || role.includes(q);
  });

  const getInitials = (fName = '', lName = '') => {
    const f = fName.trim().charAt(0).toUpperCase();
    const l = lName.trim().charAt(0).toUpperCase();
    return f || l ? `${f}${l}` : 'U';
  };

  if (!profile && loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px] text-slate-500 gap-3">
        <FaSpinner className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-semibold">Loading your AutoTrack Profile...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-20">
      {feedback.text && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between text-xs font-semibold shadow-sm transition-all duration-300 ${feedback.type === 'error'
            ? 'bg-rose-50 text-rose-800 border-rose-200'
            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
            }`}
        >
          <div className="flex items-center gap-2.5">
            {feedback.type === 'error' ? (
              <FaExclamationTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
            ) : (
              <FaCheckCircle className="w-4 h-4 text-emerald-600 flex-shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback({ type: '', text: '' })}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer"
          >
            <FaTimes className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-50/80 via-slate-50/40 to-transparent pointer-events-none rounded-bl-full" />

        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 relative z-10">
          <div className="flex flex-col sm:flex-row sm:items-center gap-5">
            <div className="relative">
              <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white flex items-center justify-center text-2xl font-black shadow-md border-4 border-white tracking-wider">
                {getInitials(profile?.first_name, profile?.last_name)}
              </div>
              <div className="absolute -bottom-1 -right-1 bg-emerald-500 text-white rounded-full p-1 border-2 border-white shadow-xs" title="Verified Account">
                <FaCheck className="w-2.5 h-2.5" />
              </div>
            </div>

            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl font-black text-slate-900 tracking-tight">
                  {isWorkshopRole ? 'Workshop Settings' : (getFullName(profile) || 'AutoTrack Member')}
                </h1>
                <span className={`px-3 py-0.5 rounded-full text-[11px] font-extrabold uppercase tracking-wider border shadow-2xs ${isWorkshopRole
                  ? 'bg-blue-50 text-blue-700 border-blue-200'
                  : normalizedRole === 'ADMIN'
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                  }`}>
                  {isWorkshopRole ? (centerFormData.name || 'Verified Workshop') : normalizedRole === 'ADMIN' ? 'System Administrator' : 'Vehicle Owner'}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1.5 flex-wrap">
                <span className="text-xs font-mono font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md">
                  @{profile?.username || 'user'}
                </span>
                <span className="text-slate-300">•</span>
                <p className="text-xs text-slate-500 font-mono flex items-center gap-2">
                  <FaEnvelope className="w-3 h-3 text-slate-400" />
                  <span>{profile?.email}</span>
                  {profile?.phone && (
                    <>
                      <span className="text-slate-300">•</span>
                      <FaPhone className="w-2.5 h-2.5 text-slate-400" />
                      <span>{profile.phone}</span>
                    </>
                  )}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleSaveEverything}
              disabled={savingAll}
              className="flex items-center gap-2.5 px-6 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
            >
              {savingAll ? (
                <>
                  <FaSpinner className="w-4 h-4 animate-spin" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                <>
                  <FaSave className="w-4 h-4" />
                  <span>Save Everything</span>
                </>
              )}
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-8 pt-6 border-t border-slate-100 overflow-x-auto text-xs font-bold scrollbar-none">
          <button
            type="button"
            onClick={() => setActiveTab('personal')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'personal'
              ? 'bg-blue-50 text-blue-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
          >
            <FaUser className="w-3.5 h-3.5" />
            <span>Personal Details</span>
          </button>

          {isServiceCenter && (
            <button
              type="button"
              onClick={() => setActiveTab('workshop')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${(activeTab === 'workshop' || activeTab === 'technicians')
                ? 'bg-blue-50 text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
            >
              <FaBuilding className="w-3.5 h-3.5" />
              <span>Workshop Settings</span>
              {centerFormData.is_open ? (
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              ) : (
                <span className="w-2 h-2 rounded-full bg-rose-500" />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('preferences')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'preferences'
              ? 'bg-blue-50 text-blue-700 shadow-2xs'
              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
          >
            <FaBell className="w-3.5 h-3.5" />
            <span>Email Alerts & Notifications</span>
          </button>

          {normalizedRole === 'ADMIN' && (
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all cursor-pointer whitespace-nowrap ${activeTab === 'users'
                ? 'bg-blue-50 text-blue-700 shadow-2xs'
                : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                }`}
            >
              <FaUsers className="w-3.5 h-3.5" />
              <span>User Governance ({users.length})</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'personal' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FaUser className="text-blue-600" />
                <span>Personal Credentials & Contact Information</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Update your registered first and last name, primary telephone number, and review system-assigned roles.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div className="sm:col-span-2 bg-gradient-to-r from-blue-50/70 to-indigo-50/50 border border-blue-100 rounded-2xl p-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-2">
                  <label className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
                    <span className="text-blue-600 font-black text-sm">@</span>
                    <span>Unique Username (Handle)</span>
                  </label>
                  <span className="text-[11px] text-slate-500 font-medium">
                    Easy for workshops & service centers to find your records without needing a long UID
                  </span>
                </div>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-sm select-none">
                    @
                  </span>
                  <input
                    type="text"
                    value={profile?.username || ''}
                    onChange={(e) => {
                      const clean = e.target.value.replace(/^@/, '').toLowerCase().replace(/[^a-z0-9_.]/g, '');
                      setProfile({ ...profile, username: clean });
                    }}
                    placeholder="Enter username"
                    className="w-full text-xs pl-8 pr-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono font-bold text-slate-900 shadow-2xs"
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5">
                  3–30 characters (letters, numbers, underscores, or dots). Your profile handle is <strong className="text-blue-700 font-mono">@{profile?.username || 'username'}</strong>.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">First Name</label>
                <input
                  type="text"
                  value={profile?.first_name || ''}
                  onChange={(e) => setProfile({ ...profile, first_name: e.target.value })}
                  placeholder="Enter your first name"
                  className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={profile?.last_name || ''}
                  onChange={(e) => setProfile({ ...profile, last_name: e.target.value })}
                  placeholder="Enter your last name"
                  className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-medium text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5 flex items-center justify-between">
                  <span>Email Address</span>
                  <span className="text-[10px] text-slate-400 font-normal">Read-only (Primary Key)</span>
                </label>
                <div className="relative">
                  <input
                    type="email"
                    value={profile?.email || ''}
                    readOnly
                    className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 font-mono cursor-not-allowed select-all"
                  />
                  <FaShieldAlt className="absolute right-3.5 top-3.5 w-3.5 h-3.5 text-slate-400" />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Contact Phone Number</label>
                <input
                  type="tel"
                  value={profile?.phone || ''}
                  onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                  placeholder="+92 300 1234567"
                  className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Account Role</label>
                <input
                  type="text"
                  value={profile?.role || 'OWNER'}
                  readOnly
                  className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 font-bold uppercase tracking-wider cursor-not-allowed"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Account Identification UUID</label>
                <input
                  type="text"
                  value={profile?.id || ''}
                  readOnly
                  className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-slate-100 text-slate-400 font-mono cursor-not-allowed select-all text-[11px]"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
              <button
                type="button"
                onClick={handleSavePersonal}
                disabled={savingPersonal}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
              >
                {savingPersonal ? (
                  <>
                    <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  <>
                    <FaSave className="w-3.5 h-3.5" />
                    <span>Save Personal Details</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {(activeTab === 'workshop' || activeTab === 'technicians') && isServiceCenter && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FaBuilding className="text-blue-600" />
                  <span>Service Center & Workshop Operations</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Configure your public center profile, operating schedule, and precision GPS dispatch coordinates.
                </p>
              </div>

              <div className="flex items-center gap-3 flex-wrap">
                <div className="flex items-center gap-3 bg-slate-50 p-2.5 rounded-2xl border border-slate-200">
                  <span className="text-xs font-bold text-slate-700">Workshop Status:</span>
                  <button
                    type="button"
                    onClick={() => setCenterFormData((prev) => ({ ...prev, is_open: !prev.is_open }))}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer shadow-2xs ${centerFormData.is_open
                      ? 'bg-emerald-600 text-white'
                      : 'bg-rose-600 text-white'
                      }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${centerFormData.is_open ? 'bg-white animate-pulse' : 'bg-white'}`} />
                    <span>{centerFormData.is_open ? 'OPEN FOR SERVICE' : 'CLOSED TEMPORARILY'}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleSaveWorkshop}
                  disabled={savingCenter}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
                >
                  {savingCenter ? (
                    <>
                      <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                      <span>Saving Workshop...</span>
                    </>
                  ) : (
                    <>
                      <FaSave className="w-3.5 h-3.5" />
                      <span>Save Workshop Details</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
              <div className="lg:col-span-2 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Workshop Center Name</label>
                    <input
                      type="text"
                      name="name"
                      value={centerFormData.name}
                      onChange={handleCenterInputChange}
                      placeholder="Enter workshop name"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-semibold text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Public Contact Phone</label>
                    <input
                      type="tel"
                      name="phone"
                      value={centerFormData.phone}
                      onChange={handleCenterInputChange}
                      placeholder="Contact phone (e.g. +92-51-2856100)"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono text-slate-900"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Street Address</label>
                    <input
                      type="text"
                      name="address"
                      value={centerFormData.address}
                      onChange={handleCenterInputChange}
                      placeholder="Street address"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-medium text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">City</label>
                    <input
                      type="text"
                      name="city"
                      value={centerFormData.city}
                      onChange={handleCenterInputChange}
                      placeholder="City (e.g. Islamabad)"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-medium text-slate-900"
                    />
                  </div>

                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 sm:col-span-2">
                    <span className="block text-xs font-bold text-slate-800 mb-3 flex items-center gap-1.5">
                      <FaClock className="text-blue-600" /> Daily Operating Schedule
                    </span>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Opening Time</label>
                        <input
                          type="time"
                          name="opening_time"
                          value={centerFormData.opening_time}
                          onChange={handleCenterInputChange}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 uppercase mb-1">Closing Time</label>
                        <input
                          type="time"
                          name="closing_time"
                          value={centerFormData.closing_time}
                          onChange={handleCenterInputChange}
                          className="w-full text-xs px-3 py-2 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Latitude Coordinate</label>
                    <input
                      type="number"
                      step="0.0001"
                      name="latitude"
                      value={centerFormData.latitude}
                      onChange={handleCenterInputChange}
                      placeholder="Latitude (e.g. 33.6844)"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono text-slate-900"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">Longitude Coordinate</label>
                    <input
                      type="number"
                      step="0.0001"
                      name="longitude"
                      value={centerFormData.longitude}
                      onChange={handleCenterInputChange}
                      placeholder="Longitude (e.g. 73.0479)"
                      className="w-full text-xs px-4 py-3 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100 transition-all font-mono text-slate-900"
                    />
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-3xl p-6 flex flex-col items-center justify-center text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-blue-100 text-blue-600 flex items-center justify-center shadow-inner">
                  <FaMapMarkerAlt className="w-8 h-8" />
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900">GPS Radar & Pinpoint</h3>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    {Number.isFinite(Number(centerFormData.latitude)) && Number.isFinite(Number(centerFormData.longitude))
                      ? `Current Fix: ${Number(centerFormData.latitude).toFixed(4)}, ${Number(centerFormData.longitude).toFixed(4)}`
                      : 'No coordinates pinned yet. Detect automatically or set manually.'}
                  </p>
                </div>

                <div className="w-full space-y-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleGetLocation}
                    disabled={geoLoading}
                    className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-md shadow-blue-500/10 transition-all cursor-pointer disabled:opacity-60"
                  >
                    {geoLoading ? (
                      <>
                        <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                        <span>Detecting Coordinates...</span>
                      </>
                    ) : (
                      <>
                        <FaCrosshairs className="w-3.5 h-3.5" />
                        <span>Detect My GPS Location</span>
                      </>
                    )}
                  </button>

                  {Number.isFinite(Number(centerFormData.latitude)) && Number.isFinite(Number(centerFormData.longitude)) && (
                    <button
                      type="button"
                      onClick={() => setMapModalOpen(true)}
                      className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-bold transition-all cursor-pointer"
                    >
                      <FaEye className="w-3.5 h-3.5 text-blue-600" />
                      <span>View & Verify on Map</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
              <p className="text-xs text-slate-500">
                Changes made here update your public workshop listings, invoice headers, and emergency roadside dispatch location.
              </p>
              <button
                type="button"
                onClick={handleSaveWorkshop}
                disabled={savingCenter}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-60"
              >
                {savingCenter ? (
                  <>
                    <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                    <span>Saving Workshop Details...</span>
                  </>
                ) : (
                  <>
                    <FaSave className="w-3.5 h-3.5" />
                    <span>Save Workshop Details</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <FaWrench className="text-blue-600" />
                  <span>Workshop Technicians & Mechanics Staff</span>
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Add mechanics, electricians, and diagnostic specialists. Once added, technicians immediately appear in the technician dropdown when logging services at <span className="font-semibold text-blue-600">/dashboard/services/new</span>.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to="/dashboard/services/new"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold transition-all shadow-2xs"
                >
                  <span>Log Service Job</span>
                  <FaExternalLinkAlt className="w-2.5 h-2.5" />
                </Link>
                <button
                  type="button"
                  onClick={handleClearTechs}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 text-slate-700 hover:bg-slate-200 text-xs font-bold transition-all cursor-pointer"
                  title="Clear workshop technicians roster"
                >
                  <FaRedoAlt className="w-3 h-3" />
                  <span>Clear Roster</span>
                </button>
              </div>
            </div>

            {techMessage && (
              <div className="mt-4 p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold flex items-center gap-2">
                <FaCheckCircle className="text-emerald-600" />
                <span>{techMessage}</span>
              </div>
            )}
            {techError && (
              <div className="mt-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold flex items-center gap-2">
                <FaExclamationTriangle className="text-rose-600" />
                <span>{techError}</span>
              </div>
            )}

            <form onSubmit={handleAddTechnician} className="mt-6 p-5 bg-slate-50/80 border border-slate-200 rounded-2xl space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                  <FaPlus className="text-blue-600 w-3 h-3" /> Add New Technician or Mechanic
                </span>
                <span className="text-[11px] text-slate-500 font-medium">
                  Fields marked with * are required
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Technician Full Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newTech.name}
                    onChange={(e) => setNewTech(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Master Technician / Specialist Name"
                    required
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 font-medium text-slate-900 shadow-2xs"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Designation & Specialization
                  </label>
                  <select
                    value={newTech.role}
                    onChange={(e) => setNewTech(prev => ({ ...prev, role: e.target.value }))}
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 font-medium text-slate-900 cursor-pointer shadow-2xs"
                  >
                    <option value="Master Mechanic (Engine & Transmission)">Master Mechanic (Engine & Transmission)</option>
                    <option value="Senior Brake & Suspension Specialist">Senior Brake & Suspension Specialist</option>
                    <option value="Auto Electrician & AC Specialist">Auto Electrician & AC Specialist</option>
                    <option value="Inspection & Wheel Alignment Specialist">Inspection & Wheel Alignment Specialist</option>
                    <option value="Diagnostic Technician">Diagnostic Technician</option>
                    <option value="General Service Mechanic">General Service Mechanic</option>
                    <option value="Tire & Alignment Specialist">Tire & Alignment Specialist</option>
                    <option value="Body & Paint Technician">Body & Paint Technician</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    Contact Phone Number (Optional)
                  </label>
                  <input
                    type="text"
                    value={newTech.phone}
                    onChange={(e) => setNewTech(prev => ({ ...prev, phone: e.target.value }))}
                    placeholder="e.g., +92 300 1234567"
                    className="w-full text-xs px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-blue-500 font-medium text-slate-900 shadow-2xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">Initial Availability Status:</label>
                  <button
                    type="button"
                    onClick={() => setNewTech(prev => ({ ...prev, status: prev.status === 'active' ? 'inactive' : 'active' }))}
                    className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${newTech.status === 'active'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-slate-200 text-slate-700'
                      }`}
                  >
                    {newTech.status === 'active' ? '● Active on Duty' : '○ Off Duty / Leave'}
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!newTech.name.trim()}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-98 text-white text-xs font-bold shadow-sm shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50"
                >
                  <FaPlus className="w-3 h-3" />
                  <span>Add Technician to Workshop</span>
                </button>
              </div>
            </form>

            <div className="mt-8 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Active Workshop Technicians Roster ({technicians.length})
                </h3>
                <span className="text-[11px] text-slate-400">
                  Selectable in New Service Form
                </span>
              </div>

              {techLoading ? (
                <div className="p-8 text-center text-slate-400">
                  <FaSpinner className="w-5 h-5 animate-spin mx-auto mb-2 text-blue-600" />
                  <span className="text-xs">Loading workshop roster...</span>
                </div>
              ) : technicians.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-2xl">
                  <FaUsers className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-700">No Technicians Registered</p>
                  <p className="text-[11px] text-slate-400 mt-1">Use the form above to add your first technician or mechanic.</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {technicians.map((tech) => (
                    <div
                      key={tech.id}
                      className="p-4 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl shadow-2xs flex items-center justify-between gap-3 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 text-white font-black text-sm flex items-center justify-center shrink-0 shadow-2xs">
                          {tech.name ? tech.name.charAt(0).toUpperCase() : 'T'}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-slate-900 truncate">
                              {tech.name}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleToggleTechStatus(tech)}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer transition-colors ${tech.status === 'active'
                                ? 'bg-emerald-100 text-emerald-800 hover:bg-emerald-200'
                                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                }`}
                              title="Click to toggle status"
                            >
                              {tech.status === 'active' ? 'Active' : 'On Leave'}
                            </button>
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium truncate mt-0.5">
                            {tech.role || 'Workshop Technician'}
                          </p>
                          {tech.phone && (
                            <p className="text-[10px] text-slate-400 font-mono mt-0.5 flex items-center gap-1">
                              <FaPhone className="w-2.5 h-2.5" />
                              <span>{tech.phone}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <Link
                          to="/dashboard/services/new"
                          className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 text-[11px] font-bold transition-colors"
                          title="Assign to new service record"
                        >
                          Assign
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleDeleteTechnician(tech.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove technician"
                        >
                          <FaTrash className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'preferences' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs">
          <EmailPreferences isEmbedded={true} />
        </div>
      )}

      {activeTab === 'users' && normalizedRole === 'ADMIN' && (
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <FaUsers className="text-blue-600" />
                <span>Administrative User Governance</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Manage registered user accounts, role escalations, active statuses, and directory profiles.
              </p>
            </div>

            <div className="w-full sm:w-64">
              <input
                type="text"
                placeholder="Search user name, email, or role..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full text-xs px-3.5 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:border-blue-500 transition-all"
              />
            </div>
          </div>

          {usersLoading ? (
            <div className="p-12 text-center text-slate-500">
              <FaSpinner className="w-6 h-6 animate-spin mx-auto text-blue-600 mb-2" />
              <p className="text-xs">Loading user registry...</p>
            </div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-12 text-center text-slate-400">
              <FaUsers className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p className="text-sm font-bold text-slate-700">No users found</p>
              <p className="text-xs text-slate-400 mt-0.5">Try adjusting your search filter.</p>
            </div>
          ) : (
            <div className="overflow-x-auto border border-slate-200 rounded-2xl shadow-2xs">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[11px] border-b border-slate-200">
                  <tr>
                    <th className="p-3.5">User</th>
                    <th className="p-3.5">Email</th>
                    <th className="p-3.5">Assigned Role</th>
                    <th className="p-3.5">Status</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredUsers.map((u) => {
                    const isEditing = editingUserId === u.id;
                    const uRole = String(u.role || 'OWNER').toUpperCase();

                    return (
                      <tr key={u.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="p-3.5">
                          {isEditing ? (
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={editingUserFirstName}
                                onChange={(e) => setEditingUserFirstName(e.target.value)}
                                placeholder="First"
                                className="w-24 text-xs px-2 py-1 rounded border border-slate-300"
                              />
                              <input
                                type="text"
                                value={editingUserLastName}
                                onChange={(e) => setEditingUserLastName(e.target.value)}
                                placeholder="Last"
                                className="w-24 text-xs px-2 py-1 rounded border border-slate-300"
                              />
                            </div>
                          ) : (
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-slate-100 text-slate-700 flex items-center justify-center font-bold text-xs">
                                {getInitials(u.first_name, u.last_name)}
                              </div>
                              <span className="font-bold text-slate-900">{getFullName(u) || 'Unnamed'}</span>
                            </div>
                          )}
                        </td>

                        <td className="p-3.5 font-mono text-slate-600 text-[11px]">
                          {u.email}
                        </td>

                        <td className="p-3.5">
                          {isEditing ? (
                            <select
                              value={editingUserRole}
                              onChange={(e) => setEditingUserRole(e.target.value)}
                              className="text-xs px-2 py-1 rounded border border-slate-300 bg-white"
                            >
                              <option value="owner">Vehicle Owner</option>
                              <option value="service_center">Service Center</option>
                              <option value="admin">Administrator</option>
                            </select>
                          ) : (
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase border ${uRole === 'ADMIN'
                              ? 'bg-purple-50 text-purple-700 border-purple-200'
                              : uRole === 'SERVICE_CENTER'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                              }`}>
                              {uRole}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5">
                          <button
                            type="button"
                            onClick={() => handleToggleUserStatus(u.id)}
                            className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-all cursor-pointer ${u.is_active !== false
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              }`}
                          >
                            {u.is_active !== false ? 'Active' : 'Disabled'}
                          </button>
                        </td>

                        <td className="p-3.5 text-right whitespace-nowrap">
                          {isEditing ? (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={async () => {
                                  try {
                                    const r = await axiosInstance.put(`/users/${u.id}`, {
                                      first_name: editingUserFirstName,
                                      last_name: editingUserLastName,
                                    });
                                    if (editingUserRole && editingUserRole !== u.role?.toLowerCase()) {
                                      await axiosInstance.patch(`/admin/users/${u.id}/role`, { role: editingUserRole });
                                    }
                                    const updated = r.data.user || r.data;
                                    setUsers((s) => s.map((x) => (x.id === u.id ? { ...x, ...updated, role: editingUserRole || x.role } : x)));
                                    setEditingUserId(null);
                                    showToast('User record updated successfully', 'success');
                                  } catch (err) {
                                    showToast(err.response?.data?.message || 'Failed to update user', 'error');
                                  }
                                }}
                                className="px-3 py-1 bg-blue-600 text-white rounded-lg text-xs font-bold hover:bg-blue-700 cursor-pointer"
                              >
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingUserId(null)}
                                className="px-3 py-1 bg-slate-100 text-slate-600 rounded-lg text-xs font-bold hover:bg-slate-200 cursor-pointer"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingUserId(u.id);
                                  setEditingUserFirstName(u.first_name || '');
                                  setEditingUserLastName(u.last_name || '');
                                  setEditingUserRole(u.role?.toLowerCase() || 'owner');
                                }}
                                className="p-1.5 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-600 hover:text-blue-600 transition-all cursor-pointer"
                                title="Edit User"
                              >
                                <FaEdit className="w-3.5 h-3.5" />
                              </button>
                              {uRole !== 'ADMIN' && (
                                <button
                                  type="button"
                                  onClick={() => handleDeleteUser(u.id)}
                                  className="p-1.5 rounded-lg bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 transition-all cursor-pointer"
                                  title="Delete User"
                                >
                                  <FaTrash className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-40 bg-slate-900/95 backdrop-blur-md text-white px-6 py-3.5 rounded-2xl shadow-2xl border border-slate-700/80 flex items-center gap-4 max-w-lg w-[92%] justify-between">
        <div className="flex items-center gap-2">
          <FaShieldAlt className="text-blue-400 w-4 h-4" />
          <span className="text-xs font-semibold text-slate-200">AutoTrack Profile Manager</span>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 transition-all cursor-pointer"
          >
            Back
          </button>

          <button
            type="button"
            onClick={handleSaveEverything}
            disabled={savingAll}
            className="flex items-center gap-2 px-4 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-95 text-white text-xs font-bold shadow-md shadow-blue-500/20 transition-all cursor-pointer disabled:opacity-50"
          >
            {savingAll ? (
              <>
                <FaSpinner className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </>
            ) : (
              <>
                <FaSave className="w-3.5 h-3.5" />
                <span>Save Everything</span>
              </>
            )}
          </button>
        </div>
      </div>

      <MapModal
        isOpen={mapModalOpen}
        onClose={() => setMapModalOpen(false)}
        centerName={centerFormData.name || 'Service Center Workshop'}
        latitude={Number(centerFormData.latitude)}
        longitude={Number(centerFormData.longitude)}
      />
    </div>
  );
}
