import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { 
  FaBuilding, 
  FaMapMarkerAlt, 
  FaTools, 
  FaMoneyBillWave, 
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
  FaCheck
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

const ServiceCentersTab = () => {
  const dispatch = useDispatch();
  const { serviceCenterPerformance, isLoading, error } = useSelector((state) => state.admin);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [selectedCenter, setSelectedCenter] = useState(null);
  const [dossierDetails, setDossierDetails] = useState(null);
  const [loadingDossier, setLoadingDossier] = useState(false);
  const [showDossierModal, setShowDossierModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSuspendModal, setShowSuspendModal] = useState(false);
  const [suspendTargetId, setSuspendTargetId] = useState(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  const [createForm, setCreateForm] = useState({
    name: '',
    email: '',
    password: '',
    password_confirm: '',
    city: '',
    address: '',
    phone: '',
    specialties: 'General Maintenance, Diagnostics',
    services: 'Oil Change, Brake Inspection, Engine Tune-up'
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  const formatPKR = (val) => `PKR ${(Number(val) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 })}`;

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

  const handleApprove = async (centerId) => {
    try {
      setActionLoading(true);
      await adminAPI.updateServiceCenter(centerId, { status: 'active' });
      await loadData();
      if (dossierDetails && dossierDetails.id === centerId) {
        setDossierDetails((prev) => ({ ...prev, status: 'active' }));
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve workshop');
    } finally {
      setActionLoading(false);
    }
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
      await adminAPI.suspendServiceCenter(suspendTargetId, { reason: suspendReason });
      setShowSuspendModal(false);
      setSuspendTargetId(null);
      setSuspendReason('');
      await loadData();
      if (dossierDetails && dossierDetails.id === suspendTargetId) {
        setDossierDetails((prev) => ({ ...prev, status: 'suspended' }));
      }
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
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to reactivate workshop');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateCenter = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!createForm.name.trim()) {
      setCreateError('Workshop name is required');
      return;
    }
    if (!createForm.email.trim()) {
      setCreateError('Email is required');
      return;
    }
    if (!createForm.password.trim()) {
      setCreateError('Password is required');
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
        services: createForm.services.split(',').map((s) => s.trim()).filter(Boolean),
        specialties: createForm.specialties.split(',').map((s) => s.trim()).filter(Boolean),
        status: 'active'
      };

      await adminAPI.createServiceCenter(payload);
      await loadData();
      setCreateForm({
        name: '',
        email: '',
        password: '',
        password_confirm: '',
        city: '',
        address: '',
        phone: '',
        specialties: 'General Maintenance, Diagnostics',
        services: 'Oil Change, Brake Inspection, Engine Tune-up'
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
    const totalRevenue = list.reduce((sum, c) => sum + (Number(c.totalRevenue) || 0), 0);
    const avgRating = list.length
      ? (list.reduce((sum, c) => sum + (Number(c.averageRating) || 0), 0) / list.length).toFixed(1)
      : '5.0';

    return { total: list.length, active, pending, suspended, totalServices, totalRevenue, avgRating };
  }, [serviceCenterPerformance]);

  if (isLoading && serviceCenterPerformance.length === 0) return <Loader />;

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Service Center Operations & Network</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Monitor workshop compliance, manage dossiers, evaluate financial throughput, and control network access.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="primary"
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-1.5"
          >
            <FaPlus className="w-3.5 h-3.5" /> <span>Register Workshop</span>
          </Button>
        </div>
      </div>

      {/* KPI Overview Cards */}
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
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Network Revenue</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <FaMoneyBillWave className="w-4 h-4" />
            </div>
          </div>
          <span className="text-xl sm:text-2xl font-black text-slate-900 mt-2 block">{formatPKR(stats.totalRevenue)}</span>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">Gross invoiced volume</span>
        </div>
      </div>

      {/* Pending Applications Callout */}
      {stats.pending > 0 && (
        <div className="bg-amber-50/80 border border-amber-200 rounded-2xl p-5 shadow-2xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-amber-900 flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
              Pending Workshop Applications ({stats.pending})
            </h3>
            <span className="text-xs text-amber-700 font-medium">Review and verify workshop credentials</span>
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

      {/* Search & Filters Toolbar */}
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
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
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

      {/* Workshop Cards Grid */}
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
                            {sp}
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
                      <span className="text-[10px] font-bold uppercase text-slate-500 block">Revenue</span>
                      <span className="text-sm font-black text-slate-900 block mt-0.5 truncate">{formatPKR(center.totalRevenue)}</span>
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
                    className="flex-1 py-2 px-3 bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5"
                  >
                    <FaEye className="text-xs" />
                    <span>View Workshop Dossier</span>
                  </button>

                  {status === 'active' && (
                    <button
                      type="button"
                      onClick={() => handleOpenSuspend(center.id)}
                      className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                      title="Suspend Workshop"
                    >
                      <FaBan className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {status === 'suspended' && (
                    <button
                      type="button"
                      onClick={() => handleReactivate(center.id)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
                      title="Reactivate Workshop"
                    >
                      <FaCheck className="w-3.5 h-3.5" />
                    </button>
                  )}
                  {status === 'under_review' && (
                    <button
                      type="button"
                      onClick={() => handleApprove(center.id)}
                      className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-xl transition-colors"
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

      {/* Workshop Dossier Modal */}
      <Modal
        isOpen={showDossierModal}
        onClose={() => {
          setShowDossierModal(false);
          setDossierDetails(null);
        }}
        title="Workshop Intelligence Dossier"
        size="lg"
      >
        {loadingDossier && !dossierDetails ? (
          <div className="py-12 flex justify-center"><Loader /></div>
        ) : dossierDetails ? (
          <div className="space-y-5 max-h-[80vh] overflow-y-auto pr-1">
            {/* Header & Verification Badge */}
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-lg font-black text-slate-900">{dossierDetails.name}</h3>
                  <span className={`px-2.5 py-0.5 text-xs font-bold rounded-md uppercase tracking-wider ${
                    dossierDetails.status === 'active' ? 'bg-emerald-100 text-emerald-800' :
                    dossierDetails.status === 'suspended' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                  }`}>
                    {dossierDetails.status || 'Active'}
                  </span>
                </div>
                <p className="text-xs text-slate-500 flex items-center gap-2 mt-1">
                  <span>ID: <code className="font-mono text-slate-700">{dossierDetails.id}</code></span>
                  <span>•</span>
                  <span>Trust Level: <strong className="text-slate-700 capitalize">{dossierDetails.trust_level || 'Medium'}</strong></span>
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2">
                {dossierDetails.status !== 'active' ? (
                  <Button variant="primary" size="sm" onClick={() => handleApprove(dossierDetails.id)} disabled={actionLoading}>
                    <FaCheckCircle className="mr-1" /> Approve / Activate
                  </Button>
                ) : (
                  <Button variant="danger" size="sm" onClick={() => handleOpenSuspend(dossierDetails.id)} disabled={actionLoading}>
                    <FaBan className="mr-1" /> Suspend Workshop
                  </Button>
                )}
              </div>
            </div>

            {/* Performance Metrics Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Total Services</span>
                <span className="text-xl font-black text-slate-900 mt-1 block">{dossierDetails.totalServices || 0}</span>
                <span className="text-[10px] text-slate-400">Completed jobs</span>
              </div>
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Gross Revenue</span>
                <span className="text-xl font-black text-emerald-600 mt-1 block truncate">{formatPKR(dossierDetails.totalRevenue)}</span>
                <span className="text-[10px] text-slate-400">Invoiced total</span>
              </div>
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Unique Vehicles</span>
                <span className="text-xl font-black text-blue-600 mt-1 block">{dossierDetails.uniqueVehicles || 0}</span>
                <span className="text-[10px] text-slate-400">Fleet served</span>
              </div>
              <div className="p-3.5 bg-white border border-slate-200 rounded-xl shadow-2xs">
                <span className="text-[10px] font-bold uppercase text-slate-500 block">Customer Rating</span>
                <span className="text-xl font-black text-amber-600 mt-1 block">⭐ {(Number(dossierDetails.averageRating) || 5.0).toFixed(1)}</span>
                <span className="text-[10px] text-slate-400">{dossierDetails.totalReviews || 0} reviews</span>
              </div>
            </div>

            {/* Contact & Workshop Spec */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Contact & Location Information</h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="flex items-center gap-2 text-slate-700">
                  <FaMapMarkerAlt className="text-blue-500 shrink-0" />
                  <span><strong>Address:</strong> {dossierDetails.address || 'Main Workshop'}, {dossierDetails.city || 'National'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <FaPhoneAlt className="text-emerald-500 shrink-0" />
                  <span><strong>Phone:</strong> {dossierDetails.phone || 'Not configured'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <FaEnvelope className="text-purple-500 shrink-0" />
                  <span><strong>Owner Account:</strong> {dossierDetails.owner_email || dossierDetails.email || 'Admin managed'}</span>
                </div>
                <div className="flex items-center gap-2 text-slate-700">
                  <FaClock className="text-amber-500 shrink-0" />
                  <span><strong>Operating Hours:</strong> {dossierDetails.opening_time || '08:00'} - {dossierDetails.closing_time || '18:00'}</span>
                </div>
              </div>
            </div>

            {/* Technical Specialties & Supported Services */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Services & Technical Capabilities</h4>
              <div className="flex flex-wrap gap-1.5">
                {(dossierDetails.specialties?.length ? dossierDetails.specialties : ['Diagnostics', 'Engine', 'Brakes', 'Suspension', 'Scheduled Care']).map((sp, idx) => (
                  <span key={idx} className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-lg text-xs font-semibold border border-blue-100">
                    {sp}
                  </span>
                ))}
              </div>
            </div>

            {/* Branches Network Breakdown */}
            {dossierDetails.branches?.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Branch Network ({dossierDetails.branches.length})</h4>
                <div className="space-y-2">
                  {dossierDetails.branches.map((b) => (
                    <div key={b.id} className="p-3 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-slate-900">{b.city || 'Branch'}</span>
                        <p className="text-[11px] text-slate-500">{b.address || 'Street address'}</p>
                      </div>
                      <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded font-semibold text-[10px]">
                        {b.availability_status || 'Open'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Certified Staff / Members */}
            {dossierDetails.members?.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Workshop Technicians & Personnel ({dossierDetails.members.length})</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {dossierDetails.members.map((m) => (
                    <div key={m.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-100 flex items-center justify-between text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{m.member_name || m.email || 'Staff Member'}</p>
                        <p className="text-[10px] text-slate-500 capitalize">{m.role || 'Technician'} • Trust: {Math.round((m.trust_score || 1) * 100)}%</p>
                      </div>
                      {m.is_flagged && (
                        <span className="px-2 py-0.5 bg-rose-100 text-rose-700 font-bold text-[9px] rounded">Flagged</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Recent Service Records */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-2xs space-y-3">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Recent Service Records Logged</h4>
              {dossierDetails.recentServices?.length ? (
                <div className="overflow-x-auto rounded-xl border border-slate-200">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 text-slate-700 font-bold uppercase tracking-wider text-[10px] border-b border-slate-200">
                      <tr>
                        <th className="p-2.5">Date</th>
                        <th className="p-2.5">Vehicle</th>
                        <th className="p-2.5">Service Type</th>
                        <th className="p-2.5 text-right">Invoiced Cost</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 bg-white">
                      {dossierDetails.recentServices.map((sr) => (
                        <tr key={sr.id} className="hover:bg-slate-50 transition-colors">
                          <td className="p-2.5 text-slate-500 whitespace-nowrap">
                            {sr.service_date ? new Date(sr.service_date).toLocaleDateString('en-GB') : 'Recent'}
                          </td>
                          <td className="p-2.5 font-medium text-slate-900">
                            {sr.make ? `${sr.make} ${sr.model || ''}` : sr.vin?.slice(0, 8) || 'Vehicle'}
                          </td>
                          <td className="p-2.5 text-slate-700">{sr.service_type || 'General Service'}</td>
                          <td className="p-2.5 text-right font-bold text-emerald-700">{formatPKR(sr.cost)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No recent service orders recorded yet for this workshop.</p>
              )}
            </div>

            <div className="flex items-center justify-end pt-3 border-t border-slate-100">
              <Button variant="secondary" onClick={() => setShowDossierModal(false)}>Close Dossier</Button>
            </div>
          </div>
        ) : null}
      </Modal>

      {/* Suspend Reason Modal */}
      <Modal
        isOpen={showSuspendModal}
        onClose={() => {
          setShowSuspendModal(false);
          setSuspendReason('');
        }}
        title="Suspend Workshop Account"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-xs text-slate-600">
            Provide a justification for suspending this service center. The workshop owner will be notified and their public visibility will be revoked.
          </p>
          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Reason for Suspension *</label>
            <textarea
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
              rows={3}
              placeholder="e.g. Failure to comply with safety audits or customer dispute rate threshold exceeded."
              className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-rose-500"
              required
            />
          </div>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100">
            <Button variant="secondary" onClick={() => setShowSuspendModal(false)}>Cancel</Button>
            <Button variant="danger" onClick={handleConfirmSuspend} disabled={actionLoading}>
              {actionLoading ? 'Suspending...' : 'Confirm Suspension'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Add Workshop Modal */}
      <Modal
        isOpen={showCreateModal}
        onClose={() => {
          setShowCreateModal(false);
          setCreateError('');
        }}
        title="Register Certified Workshop"
        size="md"
      >
        <form onSubmit={handleCreateCenter} className="space-y-3.5 max-h-[80vh] overflow-y-auto pr-1">
          {createError && (
            <div className="p-3 bg-rose-50 text-rose-800 rounded-xl text-xs font-semibold border border-rose-200">
              {createError}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Workshop / Business Name *</label>
            <input
              type="text"
              value={createForm.name}
              onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })}
              placeholder="e.g. Apex Certified Auto Care"
              className="input-field w-full text-xs"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Owner Email *</label>
              <input
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                placeholder="manager@apexautocare.com"
                className="input-field w-full text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Direct Phone Number</label>
              <input
                type="tel"
                value={createForm.phone}
                onChange={(e) => setCreateForm({ ...createForm, phone: e.target.value })}
                placeholder="+92 300 1234567"
                className="input-field w-full text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Password *</label>
              <input
                type="password"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                placeholder="Min. 8 characters"
                className="input-field w-full text-xs"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Confirm Password *</label>
              <input
                type="password"
                value={createForm.password_confirm}
                onChange={(e) => setCreateForm({ ...createForm, password_confirm: e.target.value })}
                placeholder="Confirm password"
                className="input-field w-full text-xs"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">City / Region</label>
              <input
                type="text"
                value={createForm.city}
                onChange={(e) => setCreateForm({ ...createForm, city: e.target.value })}
                placeholder="e.g. Lahore"
                className="input-field w-full text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Physical Address</label>
              <input
                type="text"
                value={createForm.address}
                onChange={(e) => setCreateForm({ ...createForm, address: e.target.value })}
                placeholder="Street / Sector location"
                className="input-field w-full text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-700 uppercase mb-1">Technical Specialties</label>
            <input
              type="text"
              value={createForm.specialties}
              onChange={(e) => setCreateForm({ ...createForm, specialties: e.target.value })}
              placeholder="Comma separated: Diagnostics, Engine Overhaul, Brake Service"
              className="input-field w-full text-xs"
            />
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
