import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { 
  FaBuilding, 
  FaMapMarkerAlt, 
  FaTools, 
  FaStar, 
  FaCar, 
  FaPlus, 
  FaEye, 
  FaShieldAlt, 
  FaPhoneAlt, 
  FaEnvelope, 
  FaCheckCircle, 
  FaBan, 
  FaClock, 
  FaUserCog, 
  FaReceipt, 
  FaSearch, 
  FaFilter, 
  FaExclamationTriangle,
  FaTimes,
  FaCheck,
  FaWrench,
  FaRegStar,
  FaChevronRight,
  FaCalendarAlt,
  FaIdCard,
  FaStoreAlt
} from 'react-icons/fa';
import { adminAPI } from '../adminAPI';
import {
  fetchServiceCenterPerformanceStart,
  fetchServiceCenterPerformanceSuccess,
  fetchServiceCenterPerformanceFailure,
} from '../adminSlice';
import Loader from '../../../components/common/Loader';
import Button from '../../../components/common/Button';
import Modal from '../../../components/common/Modal';

const PRESET_SPECIALTIES = [
  'General Maintenance',
  'Diagnostics & ECM',
  'Engine Overhaul',
  'Brake System',
  'Hybrid / EV Care',
  'Suspension & Steering',
  'Transmission Care',
  'AC & Climate Control',
  'Auto Electrical'
];

const PRESET_SERVICES = [
  'Oil & Filter Change',
  'Brake Inspection',
  'Full Computer Scan',
  'Wheel Alignment',
  'Battery & Alternator',
  'Transmission Fluid',
  'Cooling System Flush'
];

const ServiceCentersTab = () => {
  const dispatch = useDispatch();
  const { serviceCenterPerformance, isLoading, error } = useSelector((state) => state.admin);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [dossierDetails, setDossierDetails] = useState(null);
  const [loadingDossier, setLoadingDossier] = useState(false);
  const [dossierActiveTab, setDossierActiveTab] = useState('overview');

  const [showDossierModal, setShowDossierModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendTargetId, setSuspendTargetId] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState('');
  const [showAddBranch, setShowAddBranch] = useState(false);
  const [branchForm, setBranchForm] = useState({
    name: '',
    city: '',
    address: '',
    phone: ''
  });
  const [addingBranch, setAddingBranch] = useState(false);
  const [branchError, setBranchError] = useState('');

  const [recordSearch, setRecordSearch] = useState('');

  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirm: '',
    city: 'Lahore',
    address: '',
    phone: '',
    opening_time: '08:00',
    closing_time: '18:00',
    branch_name: '',
    specialties: ['General Maintenance', 'Diagnostics & ECM', 'Brake System'],
    services: ['Oil & Filter Change', 'Brake Inspection', 'Full Computer Scan'],
    status: 'active'
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    dispatch(fetchServiceCenterPerformanceStart());
    try {
      const data = await adminAPI.getServiceCenterPerformance();
      dispatch(fetchServiceCenterPerformanceSuccess(Array.isArray(data) ? data : []));
    } catch (err) {
      dispatch(
        fetchServiceCenterPerformanceFailure(
          err.response?.data?.message || err.response?.data?.error || 'Failed to fetch workshop data'
        )
      );
    }
  }, [dispatch]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openDossier = async (center) => {
    setSelectedCenter(center);
    setShowDossierModal(true);
    setLoadingDossier(true);
    setDossierActiveTab('overview');
    setShowAddBranch(false);
    setStatusFeedback('');
    try {
      const res = await adminAPI.getServiceCenter(center.id);
      if (res?.center) {
        setDossierDetails(res.center);
      } else {
        setDossierDetails(center);
      }
    } catch (err) {
      console.error('Failed to fetch full dossier, using cached performance data', err);
      setDossierDetails(center);
    } finally {
      setLoadingDossier(false);
    }
  };

  const handleStatusChange = async (targetId, newStatus) => {
    if (newStatus === 'suspended') {
      handleOpenSuspend(targetId);
      return;
    }

    try {
      setActionLoading(true);
      await adminAPI.updateServiceCenter(targetId, { status: newStatus });
      await loadData();

      if (dossierDetails && dossierDetails.id === targetId) {
        setDossierDetails((prev) => ({ ...prev, status: newStatus }));
      }
      setStatusFeedback(`Status changed to ${newStatus.replace('_', ' ').toUpperCase()}`);
      setTimeout(() => setStatusFeedback(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || `Failed to update status to ${newStatus}`);
    } finally {
      setActionLoading(false);
    }
  };

  const handleTrustLevelChange = async (targetId, newTrust) => {
    try {
      setActionLoading(true);
      await adminAPI.updateServiceCenter(targetId, { trust_level: newTrust });
      await loadData();
      if (dossierDetails && dossierDetails.id === targetId) {
        setDossierDetails((prev) => ({ ...prev, trust_level: newTrust }));
      }
      setStatusFeedback(`Trust tier updated to ${newTrust.toUpperCase()}`);
      setTimeout(() => setStatusFeedback(''), 3000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update trust tier');
    } finally {
      setActionLoading(false);
    }
  };

  const handleApprove = async (centerId) => {
    await handleStatusChange(centerId, 'active');
  };

  const handleOpenSuspend = (centerId) => {
    setSuspendTargetId(centerId);
    setSuspendReason('');
    setShowSuspendModal(true);
  };

  const handleConfirmSuspend = async () => {
    if (!suspendReason.trim()) {
      alert('Please provide a reason for suspension.');
      return;
    }
    try {
      setActionLoading(true);
      await adminAPI.suspendServiceCenter(suspendTargetId, { reason: suspendReason.trim() });
      setShowSuspendModal(false);
      setSuspendTargetId(null);
      setSuspendReason('');
      await loadData();
      if (dossierDetails && dossierDetails.id === suspendTargetId) {
        setDossierDetails((prev) => ({ ...prev, status: 'suspended' }));
      }
      setStatusFeedback('Workshop suspended.');
      setTimeout(() => setStatusFeedback(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to suspend workshop');
    } finally {
      setActionLoading(false);
    }
  };

  const handleReactivate = async (centerId) => {
    try {
      setActionLoading(true);
      await adminAPI.reactivateServiceCenter(centerId);
      await loadData();
      if (dossierDetails && dossierDetails.id === centerId) {
        setDossierDetails((prev) => ({ ...prev, status: 'active' }));
      }
      setStatusFeedback('Workshop reactivated successfully.');
      setTimeout(() => setStatusFeedback(''), 4000);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reactivate workshop');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAddBranchSubmit = async (e) => {
    e.preventDefault();
    if (!branchForm.city.trim()) {
      setBranchError('Branch city is required');
      return;
    }
    if (!dossierDetails?.id) return;

    try {
      setAddingBranch(true);
      setBranchError('');
      const payload = {
        name: branchForm.name.trim() || `${dossierDetails.name} - ${branchForm.city.trim()} Branch`,
        city: branchForm.city.trim(),
        address: branchForm.address.trim() || null,
        phone: branchForm.phone.trim() || null
      };

      const res = await adminAPI.createBranch(dossierDetails.id, payload);
      const newBranch = res?.branch || { ...payload, id: Date.now(), availability_status: 'open', status: 'active' };

      setDossierDetails((prev) => ({
        ...prev,
        branches: [...(prev.branches || []), newBranch]
      }));

      setBranchForm({ name: '', city: '', address: '', phone: '' });
      setShowAddBranch(false);
      setStatusFeedback('Branch added successfully to network.');
      setTimeout(() => setStatusFeedback(''), 3000);
      await loadData();
    } catch (err) {
      setBranchError(err.response?.data?.message || 'Failed to create branch');
    } finally {
      setAddingBranch(false);
    }
  };

  const toggleSpecialtySelection = (sp) => {
    setCreateForm((prev) => {
      const exists = prev.specialties.includes(sp);
      return {
        ...prev,
        specialties: exists ? prev.specialties.filter((s) => s !== sp) : [...prev.specialties, sp]
      };
    });
  };

  const toggleServiceSelection = (srv) => {
    setCreateForm((prev) => {
      const exists = prev.services.includes(srv);
      return {
        ...prev,
        services: exists ? prev.services.filter((s) => s !== srv) : [...prev.services, srv]
      };
    });
  };

  const handleCreateCenter = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!createForm.name.trim()) {
      setCreateError('Workshop business name is required');
      return;
    }
    if (!createForm.email.trim()) {
      setCreateError('Owner login email is required');
      return;
    }
    if (!createForm.password.trim()) {
      setCreateError('Account password is required');
      return;
    }
    if (createForm.password !== createForm.password_confirm) {
      setCreateError('Passwords do not match');
      return;
    }
    if (createForm.password.length < 8) {
      setCreateError('Password must be at least 8 characters');
      return;
    }

    setCreating(true);
    try {
      const payload = {
        name: createForm.name.trim(),
        email: createForm.email.trim(),
        password: createForm.password,
        city: createForm.city.trim() || undefined,
        address: createForm.address.trim() || undefined,
        phone: createForm.phone.trim() || undefined,
        opening_time: createForm.opening_time || '08:00:00',
        closing_time: createForm.closing_time || '18:00:00',
        branch_name: createForm.branch_name.trim() || `${createForm.name.trim()} - Main Workshop`,
        services: createForm.services,
        specialties: createForm.specialties,
        status: createForm.status || 'active'
      };

      await adminAPI.createServiceCenter(payload);
      await loadData();
      setCreateForm({
        name: '',
        email: '',
        password: '',
        password_confirm: '',
        city: 'Lahore',
        address: '',
        phone: '',
        opening_time: '08:00',
        closing_time: '18:00',
        branch_name: '',
        specialties: ['General Maintenance', 'Diagnostics & ECM', 'Brake System'],
        services: ['Oil & Filter Change', 'Brake Inspection', 'Full Computer Scan'],
        status: 'active'
      });
      setShowCreateModal(false);
    } catch (err) {
      setCreateError(err.response?.data?.message || 'Failed to register workshop');
    } finally {
      setCreating(false);
    }
  };

  const filteredCenters = useMemo(() => {
    return (serviceCenterPerformance || []).filter((center) => {
      const q = searchQuery.toLowerCase().trim();
      const matchesSearch =
        !q ||
        center.name?.toLowerCase().includes(q) ||
        center.city?.toLowerCase().includes(q) ||
        center.address?.toLowerCase().includes(q) ||
        center.owner_email?.toLowerCase().includes(q) ||
        center.cities?.toLowerCase().includes(q);

      const status = center.status || 'active';
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' && (status === 'active' || status === 'approved')) ||
        (statusFilter === 'under_review' && (status === 'under_review' || status === 'pending')) ||
        (statusFilter === 'suspended' && status === 'suspended');

      return matchesSearch && matchesStatus;
    });
  }, [serviceCenterPerformance, searchQuery, statusFilter]);

  const stats = useMemo(() => {
    const list = serviceCenterPerformance || [];
    const active = list.filter((c) => (c.status || 'active') === 'active').length;
    const pending = list.filter((c) => c.status === 'under_review' || c.status === 'pending').length;
    const suspended = list.filter((c) => c.status === 'suspended').length;
    const totalServices = list.reduce((sum, c) => sum + (Number(c.totalServices) || 0), 0);
    const totalVehicles = list.reduce((sum, c) => sum + (Number(c.uniqueVehicles) || 0), 0);
    const avgRating = list.length
      ? (list.reduce((sum, c) => sum + (Number(c.averageRating) || 0), 0) / list.length).toFixed(1)
      : '5.0';

    return { total: list.length, active, pending, suspended, totalServices, totalVehicles, avgRating };
  }, [serviceCenterPerformance]);

  const filteredDossierServices = useMemo(() => {
    if (!dossierDetails?.recentServices) return [];
    if (!recordSearch.trim()) return dossierDetails.recentServices;
    const q = recordSearch.toLowerCase().trim();
    return dossierDetails.recentServices.filter((sr) => {
      return (
        sr.service_type?.toLowerCase().includes(q) ||
        sr.make?.toLowerCase().includes(q) ||
        sr.model?.toLowerCase().includes(q) ||
        sr.license_plate?.toLowerCase().includes(q) ||
        sr.vin?.toLowerCase().includes(q) ||
        sr.description?.toLowerCase().includes(q)
      );
    });
  }, [dossierDetails?.recentServices, recordSearch]);

  if (isLoading && serviceCenterPerformance.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Service Center Operations & Network</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor workshop compliance, manage dossiers, evaluate operational throughput, and control network access.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <FaPlus className="w-3.5 h-3.5" /> <span>Register Workshop</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Network Capacity</span>
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <FaBuilding className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{stats.total} Centers</span>
          <span className="text-[11px] text-emerald-600 font-medium mt-0.5 block">{stats.active} Active • {stats.pending} Pending</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Completed Work</span>
            <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
              <FaTools className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{stats.totalServices.toLocaleString()}</span>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">Verified service logs</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Satisfaction</span>
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center">
              <FaStar className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">⭐ {stats.avgRating}</span>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">Owner satisfaction index</span>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Fleet Coverage</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FaCar className="w-4 h-4" />
            </div>
          </div>
          <span className="text-2xl font-black text-slate-900 mt-2 block">{stats.totalVehicles.toLocaleString()}</span>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">Unique vehicles serviced</span>
        </div>
      </div>

      {stats.pending > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-900 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              Pending Workshop Applications ({stats.pending})
            </h3>
            <span className="text-xs text-amber-700 font-medium">Review credentials and activate</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {serviceCenterPerformance
              .filter((c) => c.status === 'under_review' || c.status === 'pending')
              .map((pc) => (
                <div key={pc.id} className="p-4 bg-white border border-amber-200 rounded-xl flex items-center justify-between gap-3 shadow-2xs">
                  <div>
                    <h4 className="text-sm font-extrabold text-slate-900">{pc.name}</h4>
                    <p className="text-xs text-slate-500">{pc.city || pc.address || 'Address pending'} {pc.owner_email ? `• ${pc.owner_email}` : ''}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="primary" size="sm" onClick={() => handleApprove(pc.id)} disabled={actionLoading}>
                      Approve
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => openDossier(pc)}>
                      Dossier
                    </Button>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      <div className="bg-white border border-slate-200 rounded-2xl p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <FaSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search workshop name, city, address, or email..."
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-blue-500"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'all', label: `All (${stats.total})` },
            { id: 'active', label: `Active (${stats.active})` },
            { id: 'under_review', label: `Pending (${stats.pending})` },
            { id: 'suspended', label: `Suspended (${stats.suspended})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                statusFilter === tab.id
                  ? 'bg-blue-600 text-white shadow-2xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-50 text-rose-800 text-xs font-semibold border border-rose-200">
          {error}
        </div>
      )}

      {filteredCenters.length === 0 ? (
        <div className="p-12 text-center bg-white border border-slate-200 rounded-2xl shadow-2xs text-slate-400">
          <FaBuilding className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm font-bold text-slate-700">No service centers match your criteria.</p>
          <p className="text-xs text-slate-400 mt-1">Try refining your search terms or registering a new workshop.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredCenters.map((center) => {
            const status = center.status || 'active';
            const statusBadge =
              status === 'active'
                ? { bg: 'bg-emerald-100 text-emerald-800 border-emerald-200', label: 'Active' }
                : status === 'suspended'
                ? { bg: 'bg-rose-100 text-rose-800 border-rose-200', label: 'Suspended' }
                : { bg: 'bg-amber-100 text-amber-800 border-amber-200', label: 'Under Review' };

            return (
              <div
                key={center.id}
                className="bg-white border border-slate-200 rounded-2xl p-5 shadow-2xs hover:border-slate-300 hover:shadow-xs transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-black text-slate-900 truncate">{center.name}</h3>
                      </div>
                      <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5 truncate">
                        <FaMapMarkerAlt className="text-blue-500 shrink-0 text-[10px]" />
                        <span>{center.city || center.cities || center.address || 'National Coverage'}</span>
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 text-[10px] font-bold rounded-md border shrink-0 ${statusBadge.bg}`}>
                      {statusBadge.label}
                    </span>
                  </div>

                  {center.specialties && (
                    <div className="flex flex-wrap gap-1 mb-3">
                      {(Array.isArray(center.specialties) ? center.specialties : [center.specialties])
                        .slice(0, 2)
                        .map((sp, idx) => (
                          <span key={idx} className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                            {typeof sp === 'object' && sp !== null ? sp.name : sp}
                          </span>
                        ))}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2 mt-3 pt-3 border-t border-slate-100">
                    <div className="bg-slate-50 p-2.5 rounded-xl">
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">Services</span>
                      <span className="text-sm font-black text-slate-900 block mt-0.5">{center.totalServices || 0}</span>
                    </div>
                    <div className="bg-slate-50 p-2.5 rounded-xl">
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">Trust Tier</span>
                      <span className="text-sm font-black text-slate-900 block mt-0.5 capitalize truncate">{center.trust_level || 'Medium'}</span>
                    </div>
                    <div className="bg-slate-50 p-2.5 rounded-xl">
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">Rating</span>
                      <span className="text-sm font-black text-slate-900 block mt-0.5">⭐ {(Number(center.averageRating) || 5.0).toFixed(1)}</span>
                    </div>
                    <div className="bg-slate-50 p-2.5 rounded-xl">
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">Vehicles</span>
                      <span className="text-sm font-black text-slate-900 block mt-0.5">{center.uniqueVehicles || 0}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => openDossier(center)}
                    className="flex-1 py-2 px-3 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FaEye className="text-xs" />
                    <span>View Workshop Dossier</span>
                  </button>

                  {status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleOpenSuspend(center.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      title="Suspend Workshop"
                    >
                      <FaBan className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {status === 'suspended' && (
                    <button
                      type="button"
                      onClick={() => handleReactivate(center.id)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                      title="Reactivate Workshop"
                    >
                      <FaCheck className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {status === 'under_review' && (
                    <button
                      type="button"
                      onClick={() => handleApprove(center.id)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors cursor-pointer"
                      title="Approve Workshop"
                    >
                      <FaCheck className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showDossierModal}
        onClose={() => {
          setShowDossierModal(false);
          setDossierDetails(null);
          setShowAddBranch(false);
        }}
        title="Workshop Intelligence Dossier"
        size="xl"
      >
        {loadingDossier && !dossierDetails ? (
          <div className="py-16 flex flex-col items-center justify-center gap-3">
            <Loader />
            <p className="text-xs text-slate-500 font-medium">Aggregating telemetry, branches & compliance metrics...</p>
          </div>
        ) : dossierDetails ? (
          <div className="space-y-6">
            <div className="bg-slate-900 text-white rounded-2xl p-5 shadow-sm border border-slate-800">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-black tracking-tight">{dossierDetails.name}</h3>
                    <span className={`px-2.5 py-0.5 text-xs font-bold rounded-md uppercase tracking-wider ${
                      dossierDetails.status === 'active' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' :
                      dossierDetails.status === 'suspended' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' : 
                      'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                    }`}>
                      {dossierDetails.status || 'Active'}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                    <span>ID: <code className="font-mono text-slate-300">{dossierDetails.id}</code></span>
                    <span>•</span>
                    <span>Rating: <strong className="text-amber-400">⭐ {(Number(dossierDetails.averageRating) || 5.0).toFixed(1)}</strong> ({dossierDetails.totalReviews || 0} reviews)</span>
                    <span>•</span>
                    <span>Trust Level: <strong className="capitalize text-slate-200">{dossierDetails.trust_level || 'Medium'}</strong></span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <div className="bg-slate-800/90 p-1 rounded-xl border border-slate-700 flex items-center gap-1">
                    <span className="text-[10px] uppercase font-bold text-slate-400 px-2">Status:</span>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusChange(dossierDetails.id, 'active')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        dossierDetails.status === 'active'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                      }`}
                    >
                      Active
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleStatusChange(dossierDetails.id, 'under_review')}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        dossierDetails.status === 'under_review' || dossierDetails.status === 'pending'
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                      }`}
                    >
                      Under Review
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleOpenSuspend(dossierDetails.id)}
                      className={`px-2.5 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                        dossierDetails.status === 'suspended'
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-300 hover:text-white hover:bg-slate-700/60'
                      }`}
                    >
                      Suspended
                    </button>
                  </div>

                  <div className="bg-slate-800/90 px-2 py-1 rounded-xl border border-slate-700 flex items-center gap-1.5 text-xs">
                    <span className="text-[10px] uppercase font-bold text-slate-400">Trust:</span>
                    {['low', 'medium', 'high'].map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        disabled={actionLoading}
                        onClick={() => handleTrustLevelChange(dossierDetails.id, tier)}
                        className={`capitalize px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer transition-colors ${
                          (dossierDetails.trust_level || 'medium').toLowerCase() === tier
                            ? 'bg-blue-600 text-white'
                            : 'text-slate-300 hover:bg-slate-700'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {statusFeedback && (
                <div className="mt-3 py-1.5 px-3 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded-xl text-xs font-bold flex items-center gap-2">
                  <FaCheckCircle className="text-emerald-400" />
                  <span>{statusFeedback}</span>
                </div>
              )}
            </div>

            <div className="border-b border-slate-200">
              <nav className="flex space-x-2 sm:space-x-4 overflow-x-auto" aria-label="Tabs">
                {[
                  { id: 'overview', label: 'Overview & Specs', icon: <FaBuilding className="text-xs" /> },
                  { id: 'branches', label: `Branch Network (${dossierDetails.branches?.length || 0})`, icon: <FaMapMarkerAlt className="text-xs" /> },
                  { id: 'staff', label: `Staff & Technicians (${dossierDetails.members?.length || 0})`, icon: <FaUserCog className="text-xs" /> },
                  { id: 'records', label: `Service Records (${dossierDetails.recentServices?.length || 0})`, icon: <FaReceipt className="text-xs" /> },
                  { id: 'reviews', label: `Governance & Reviews (${dossierDetails.reviews?.length || 0})`, icon: <FaStar className="text-xs" /> },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setDossierActiveTab(tab.id)}
                    className={`py-2.5 px-3 font-bold text-xs border-b-2 flex items-center gap-1.5 transition-all whitespace-nowrap cursor-pointer ${
                      dossierActiveTab === tab.id
                        ? 'border-blue-600 text-blue-600'
                        : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                ))}
              </nav>
            </div>

            {dossierActiveTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Services</span>
                    <span className="text-2xl font-black text-slate-900 mt-1 block">{dossierDetails.totalServices || 0}</span>
                    <span className="text-[10px] text-slate-400">Recorded maintenance events</span>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Fleet Served</span>
                    <span className="text-2xl font-black text-blue-600 mt-1 block">{dossierDetails.uniqueVehicles || 0}</span>
                    <span className="text-[10px] text-slate-400">Distinct vehicle profiles</span>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Compliance Tier</span>
                    <span className="text-2xl font-black text-emerald-600 mt-1 block capitalize truncate">{dossierDetails.trust_level || 'Medium'}</span>
                    <span className="text-[10px] text-slate-400">Security & audit rating</span>
                  </div>
                  <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl shadow-2xs">
                    <span className="text-[10px] font-bold uppercase text-slate-500 block">Customer Rating</span>
                    <span className="text-2xl font-black text-amber-500 mt-1 block">⭐ {(Number(dossierDetails.averageRating) || 5.0).toFixed(1)}</span>
                    <span className="text-[10px] text-slate-400">{dossierDetails.totalReviews || 0} owner feedback reviews</span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                      <FaMapMarkerAlt className="text-blue-500" />
                      <span>Contact & Location Dossier</span>
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Street Address:</span>
                        <span className="font-semibold text-slate-900">{dossierDetails.address || 'Central Facility'}, {dossierDetails.city || 'National'}</span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Telephone:</span>
                        <span className="font-semibold text-slate-900">{dossierDetails.phone || 'Not configured'}</span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Owner Account:</span>
                        <span className="font-semibold text-blue-600">{dossierDetails.owner_email || dossierDetails.email || 'Admin Assigned'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
                    <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                      <FaClock className="text-amber-500" />
                      <span>Operating Schedule & Availability</span>
                    </h4>
                    <div className="space-y-2 text-xs">
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Hours:</span>
                        <span className="font-semibold text-slate-900">{dossierDetails.opening_time ? dossierDetails.opening_time.slice(0, 5) : '08:00'} to {dossierDetails.closing_time ? dossierDetails.closing_time.slice(0, 5) : '18:00'}</span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Public Status:</span>
                        <span className={`px-2 py-0.5 text-[10px] font-bold rounded ${
                          dossierDetails.is_open !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-700'
                        }`}>
                          {dossierDetails.is_open !== false ? 'Open for Bookings' : 'Closed'}
                        </span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-700">
                        <span className="w-24 text-slate-400 shrink-0 font-medium">Emergency Care:</span>
                        <span className="font-semibold text-slate-900">{dossierDetails.emergency_dispatch_enabled ? '24/7 Dispatch Enabled' : 'Standard Routine Care'}</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <FaWrench className="text-purple-500" />
                    <span>Technical Capabilities & Supported Services</span>
                  </h4>
                  <div className="space-y-2">
                    <div>
                      <span className="text-[11px] font-medium text-slate-500 block mb-1">Certified Specialties:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {(dossierDetails.specialties?.length ? dossierDetails.specialties : ['General Maintenance', 'Diagnostics', 'Brake Systems']).map((sp, idx) => (
                          <span key={idx} className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold border border-blue-100">
                            {typeof sp === 'object' && sp !== null ? sp.name : sp}
                          </span>
                        ))}
                      </div>
                    </div>

                    {dossierDetails.services?.length > 0 && (
                      <div className="pt-2">
                        <span className="text-[11px] font-medium text-slate-500 block mb-1">Standard Catalog:</span>
                        <div className="flex flex-wrap gap-1.5">
                          {dossierDetails.services.map((srv, idx) => (
                            <span key={srv?.id || idx} className="px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg text-xs font-medium">
                              {typeof srv === 'object' && srv !== null ? srv.name : srv}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {dossierActiveTab === 'branches' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Registered Branches ({dossierDetails.branches?.length || 0})</h4>
                    <p className="text-xs text-slate-500">Multi-city workshop physical facilities and dispatch outlets.</p>
                  </div>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowAddBranch(!showAddBranch)}
                    className="flex items-center gap-1.5 cursor-pointer"
                  >
                    <FaPlus className="text-xs" />
                    <span>{showAddBranch ? 'Cancel' : 'Add Branch'}</span>
                  </Button>
                </div>

                {showAddBranch && (
                  <form onSubmit={handleAddBranchSubmit} className="p-4 bg-blue-50/60 border border-blue-200 rounded-xl space-y-3">
                    <h5 className="text-xs font-bold text-blue-900 uppercase tracking-wider">Add New Branch Facility</h5>
                    {branchError && (
                      <div className="p-2.5 bg-rose-100 text-rose-800 rounded-lg text-xs font-semibold">
                        {branchError}
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Branch Name</label>
                        <input
                          type="text"
                          value={branchForm.name}
                          onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })}
                          placeholder={`e.g. ${dossierDetails.name} - Gulberg Branch`}
                          className="input-field w-full text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">City / Region *</label>
                        <input
                          type="text"
                          value={branchForm.city}
                          onChange={(e) => setBranchForm({ ...branchForm, city: e.target.value })}
                          placeholder="e.g. Lahore, Karachi, Islamabad"
                          className="input-field w-full text-xs bg-white"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Physical Address</label>
                        <input
                          type="text"
                          value={branchForm.address}
                          onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })}
                          placeholder="Street / Sector location"
                          className="input-field w-full text-xs bg-white"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-bold text-slate-700 mb-1">Direct Phone</label>
                        <input
                          type="tel"
                          value={branchForm.phone}
                          onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })}
                          placeholder="+92 300 0000000"
                          className="input-field w-full text-xs bg-white"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="secondary" size="sm" type="button" onClick={() => setShowAddBranch(false)}>
                        Cancel
                      </Button>
                      <Button variant="primary" size="sm" type="submit" disabled={addingBranch}>
                        {addingBranch ? 'Creating...' : 'Save Branch'}
                      </Button>
                    </div>
                  </form>
                )}

                {dossierDetails.branches?.length ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {dossierDetails.branches.map((b) => (
                      <div key={b.id} className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <h5 className="font-bold text-slate-900 text-sm">{b.name || `${b.city} Branch`}</h5>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <FaMapMarkerAlt className="text-blue-500 text-[10px]" />
                              <span>{b.address || 'Street address pending'}, {b.city}</span>
                            </p>
                          </div>
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            b.availability_status === 'open' || b.status === 'active'
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-slate-100 text-slate-700'
                          }`}>
                            {b.availability_status || b.status || 'Active'}
                          </span>
                        </div>
                        {b.phone && (
                          <p className="text-xs text-slate-600 flex items-center gap-1.5 pt-1 border-t border-slate-100">
                            <FaPhoneAlt className="text-slate-400 text-[10px]" />
                            <span>{b.phone}</span>
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-400">
                    <FaStoreAlt className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-bold text-slate-700">No external branches registered yet.</p>
                    <p className="text-[11px] text-slate-500 mt-1">This workshop currently operates solely from its main primary headquarters.</p>
                  </div>
                )}
              </div>
            )}

            {dossierActiveTab === 'staff' && (
              <div className="space-y-4">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Personnel & Certified Technicians ({dossierDetails.members?.length || 0})</h4>
                  <p className="text-xs text-slate-500">Service managers, diagnosticians, and accredited mechanics linked to this center.</p>
                </div>

                {dossierDetails.members?.length ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {dossierDetails.members.map((m) => (
                      <div key={m.id} className="p-3.5 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 text-sm truncate">{m.member_name || m.email || 'Staff Member'}</p>
                          <p className="text-xs text-slate-500 truncate">{m.email}</p>
                          <div className="flex items-center gap-2 mt-1.5">
                            <span className="px-2 py-0.5 bg-blue-50 text-blue-700 text-[10px] font-bold rounded uppercase">
                              {m.role || 'Technician'}
                            </span>
                            <span className="text-[11px] text-slate-500">
                              Trust: <strong className="text-slate-800">{m.trust_score ? `${(Number(m.trust_score) * 100).toFixed(0)}%` : '100%'}</strong>
                            </span>
                          </div>
                        </div>
                        {m.is_flagged ? (
                          <span className="px-2.5 py-1 bg-rose-100 text-rose-700 font-bold text-[10px] rounded-lg border border-rose-200 shrink-0">
                            Flagged
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 bg-emerald-50 text-emerald-700 font-bold text-[10px] rounded-lg border border-emerald-100 shrink-0">
                            Good Standing
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-400">
                    <FaUserCog className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-bold text-slate-700">No individual technicians registered yet.</p>
                    <p className="text-[11px] text-slate-500 mt-1">Direct workshop owner is managing all incoming dispatches and service orders.</p>
                  </div>
                )}
              </div>
            )}

            {dossierActiveTab === 'records' && (
              <div className="space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Historical Service Records</h4>
                    <p className="text-xs text-slate-500">Verified maintenance logs stamped and completed by this workshop.</p>
                  </div>
                  <div className="relative w-full sm:w-64">
                    <FaSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
                    <input
                      type="text"
                      value={recordSearch}
                      onChange={(e) => setRecordSearch(e.target.value)}
                      placeholder="Filter vehicle, type, VIN..."
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs focus:bg-white"
                    />
                  </div>
                </div>

                {filteredDossierServices.length > 0 ? (
                  <div className="overflow-x-auto rounded-xl border border-slate-200 shadow-2xs">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                        <tr>
                          <th className="p-3">Date</th>
                          <th className="p-3">Vehicle</th>
                          <th className="p-3">Service Type</th>
                          <th className="p-3">License Plate</th>
                          <th className="p-3 text-right">Odometer Mileage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 bg-white">
                        {filteredDossierServices.map((sr) => (
                          <tr key={sr.id} className="hover:bg-slate-50 transition-colors">
                            <td className="p-3 text-slate-500 whitespace-nowrap">
                              {sr.service_date ? new Date(sr.service_date).toLocaleDateString('en-GB') : 'Recent'}
                            </td>
                            <td className="p-3 font-bold text-slate-900">
                              {sr.make ? `${sr.make} ${sr.model || ''}` : sr.vin?.slice(0, 8) || 'Vehicle'}
                            </td>
                            <td className="p-3">
                              <span className="px-2 py-0.5 bg-blue-50 text-blue-700 font-semibold rounded text-[11px]">
                                {sr.service_type || 'General Service'}
                              </span>
                            </td>
                            <td className="p-3 font-mono text-slate-700">
                              {sr.license_plate || '—'}
                            </td>
                            <td className="p-3 text-right font-bold text-slate-800">
                              {sr.mileage_recorded ? `${Number(sr.mileage_recorded).toLocaleString()} km` : 'Recorded'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-400">
                    <FaReceipt className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p className="text-xs font-bold text-slate-700">No service records match.</p>
                    <p className="text-[11px] text-slate-500 mt-1">Completed maintenance orders will appear here automatically.</p>
                  </div>
                )}
              </div>
            )}

            {dossierActiveTab === 'reviews' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-sm font-bold text-slate-900">Customer Reviews & Governance Ratings</h4>
                    <p className="text-xs text-slate-500">Verified vehicle owner evaluations following completed services.</p>
                  </div>
                  <div className="text-right">
                    <span className="text-lg font-black text-amber-500">⭐ {(Number(dossierDetails.averageRating) || 5.0).toFixed(1)}</span>
                    <span className="text-xs text-slate-400 block">{dossierDetails.totalReviews || 0} reviews</span>
                  </div>
                </div>

                {dossierDetails.reviews?.length ? (
                  <div className="space-y-3">
                    {dossierDetails.reviews.map((rev) => (
                      <div key={rev.id} className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-xs">{rev.author_name || rev.author_email || 'Verified Owner'}</span>
                            <span className="text-amber-500 text-xs font-bold">
                              {'★'.repeat(Math.round(rev.rating || 5))}
                            </span>
                          </div>
                          <span className="text-[11px] text-slate-400">
                            {rev.created_at ? new Date(rev.created_at).toLocaleDateString() : 'Recent'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-700 leading-relaxed italic">
                          "{rev.comment || 'Comprehensive and timely service provided.'}"
                        </p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl text-slate-400">
                    <FaStar className="w-8 h-8 mx-auto mb-2 opacity-30 text-amber-400" />
                    <p className="text-xs font-bold text-slate-700">No owner reviews recorded yet.</p>
                    <p className="text-[11px] text-slate-500 mt-1">Vehicle owners can rate this workshop after completing their scheduled appointments.</p>
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-end pt-4 border-t border-slate-100">
              <Button
                variant="secondary"
                onClick={() => {
                  setShowDossierModal(false);
                  setDossierDetails(null);
                }}
              >
                Close Dossier
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        isOpen={showSuspendModal}
        onClose={() => {
          setShowSuspendModal(false);
          setSuspendReason('');
          setSuspendTargetId(null);
        }}
        title="Suspend Workshop Account"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600 leading-relaxed">
            Please provide a regulatory or operational justification for suspending this service center. The workshop owner will be notified and public dispatch eligibility will be revoked.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Reason for Suspension *</label>
            <textarea
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              rows={3}
              placeholder="e.g. Failure to maintain mandatory safety audit or excessive customer disputes."
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500"
              required
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button
              variant="secondary"
              onClick={() => {
                setShowSuspendModal(false);
                setSuspendReason('');
                setSuspendTargetId(null);
              }}
            >
              Cancel
            </Button>
            <Button variant="danger" onClick={handleConfirmSuspend} disabled={actionLoading}>
              {actionLoading ? 'Suspending...' : 'Confirm Suspension'}
            </Button>
          </div>
        </div>
      </Modal>

      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setCreateError('');
        }}
        title="Register Certified Workshop"
        size="lg"
      >
        <form onSubmit={handleCreateCenter} className="space-y-4 max-h-[80vh] overflow-y-auto pr-1">
          {createError && (
            <div className="p-3 bg-rose-50 text-rose-800 rounded-xl text-xs font-semibold border border-rose-200">
              {createError}
            </div>
          )}

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FaIdCard className="text-blue-600" />
              <span>Workshop Identity & Credentials</span>
            </h4>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Workshop / Business Name *</label>
              <input
                type="text"
                value={createForm.name}
                onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
                placeholder="e.g. Apex Certified Auto Care"
                className="input-field w-full text-xs bg-white"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Manager / Owner Email *</label>
                <input
                  type="email"
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                  placeholder="manager@apexautocare.com"
                  className="input-field w-full text-xs bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Direct Telephone</label>
                <input
                  type="tel"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                  placeholder="+92 300 1234567"
                  className="input-field w-full text-xs bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Account Password *</label>
                <input
                  type="password"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                  placeholder="Min. 8 characters"
                  className="input-field w-full text-xs bg-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Confirm Password *</label>
                <input
                  type="password"
                  value={createForm.password_confirm}
                  onChange={(e) => setCreateForm({ ...createForm, password_confirm: e.target.value })}
                  placeholder="Repeat password"
                  className="input-field w-full text-xs bg-white"
                  required
                />
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FaMapMarkerAlt className="text-emerald-600" />
              <span>Primary Branch Facility</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Primary Branch Name</label>
                <input
                  type="text"
                  value={createForm.branch_name}
                  onChange={(e) => setCreateForm({ ...createForm, branch_name: e.target.value })}
                  placeholder="e.g. Apex Auto - Main Workshop"
                  className="input-field w-full text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">City / Region *</label>
                <input
                  type="text"
                  value={createForm.city}
                  onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                  placeholder="e.g. Lahore, Karachi, Islamabad"
                  className="input-field w-full text-xs bg-white"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Physical Street Address</label>
              <input
                type="text"
                value={createForm.address}
                onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                placeholder="Plot/Shop number, Street, Sector / Industrial area"
                className="input-field w-full text-xs bg-white"
              />
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FaClock className="text-amber-500" />
              <span>Operating Hours & Status</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Opening Time</label>
                <input
                  type="time"
                  value={createForm.opening_time}
                  onChange={(e) => setCreateForm({ ...createForm, opening_time: e.target.value })}
                  className="input-field w-full text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Closing Time</label>
                <input
                  type="time"
                  value={createForm.closing_time}
                  onChange={(e) => setCreateForm({ ...createForm, closing_time: e.target.value })}
                  className="input-field w-full text-xs bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Initial Status</label>
                <select
                  value={createForm.status}
                  onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })}
                  className="input-field w-full text-xs bg-white"
                >
                  <option value="active">Active (Immediate Visibility)</option>
                  <option value="under_review">Under Review (Requires Audit)</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
              <FaTools className="text-purple-600" />
              <span>Technical Specialties</span>
            </h4>

            <div className="flex flex-wrap gap-1.5">
              {PRESET_SPECIALTIES.map((sp) => {
                const selected = createForm.specialties.includes(sp);
                return (
                  <button
                    key={sp}
                    type="button"
                    onClick={() => toggleSpecialtySelection(sp)}
                    className={`px-2.5 py-1 text-xs font-bold rounded-lg border transition-all cursor-pointer ${
                      selected
                        ? 'bg-blue-600 text-white border-blue-600 shadow-2xs'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {selected ? '✓ ' : '+ '}{sp}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-100">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                setShowCreateModal(false);
                setCreateError('');
              }}
            >
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={creating}>
              {creating ? 'Registering...' : 'Register Workshop'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export default ServiceCentersTab;
