import React, { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Siren, 
  Search, 
  PhoneCall, 
  MapPin, 
  Car, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  User, 
  CreditCard, 
  RefreshCw, 
  ArrowRight, 
  XCircle,
  Truck,
  Zap,
  SlidersHorizontal,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Send,
  Wrench,
  Sparkles,
  AlertCircle,
  Building2,
  Calendar,
  Layers,
  Check,
  Eye,
  EyeOff,
  RotateCcw,
  ToggleLeft,
  ToggleRight,
  FileText,
  Plus
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { emergencyAPI } from '../emergencyAPI';
import { serviceCentersAPI } from '../../servicecenters/serviceCentersAPI';
import { paymentsAPI } from '../../../services/paymentsAPI';

const DEFAULT_EMERGENCY_SERVICES = [
  {
    key: 'flat_tire',
    type: 'flat_tire',
    title: 'Flat Tire Puncture & Spare Installation',
    description: 'Roadside puncture repair or spare installation.',
    base_fee: 600,
    emergency_surcharge: 300,
    enabled: true,
  },
  {
    key: 'dead_battery',
    type: 'dead_battery',
    title: 'Battery Jumpstart & Alternator Test',
    description: 'Fast mobile jumpstart and terminal diagnostic.',
    base_fee: 700,
    emergency_surcharge: 350,
    enabled: true,
  },
  {
    key: 'engine_overheat',
    type: 'engine_overheat',
    title: 'Engine Overheating & Coolant Top-Up',
    description: 'Radiator inspection, coolant leak check, system bleeding, and emergency thermal cool-down.',
    base_fee: 900,
    emergency_surcharge: 450,
    enabled: true,
  },
  {
    key: 'brakes_failure',
    type: 'brakes_failure',
    title: 'Brake System / Fluid Emergency',
    description: 'Brake pad emergency inspection, brake fluid bleeding, hydraulic line check for safe towing/driving.',
    base_fee: 1000,
    emergency_surcharge: 500,
    enabled: true,
  },
  {
    key: 'fuel_empty',
    type: 'fuel_empty',
    title: 'Emergency Roadside Fuel Delivery',
    description: '5 Liters Petrol or Diesel delivered to your coordinates.',
    base_fee: 500,
    emergency_surcharge: 400,
    enabled: true,
  },
  {
    key: 'towing_breakdown',
    type: 'towing_breakdown',
    title: 'Hydraulic Flatbed Towing Recovery',
    description: 'Flatbed recovery to workshop or specified location.',
    base_fee: 1800,
    emergency_surcharge: 700,
    enabled: true,
  },
  {
    key: 'other',
    type: 'other',
    title: 'Roadside Diagnostic & Mechanical Rescue',
    description: 'Full mobile scanner OBD-II diagnosis and emergency roadside electrical/mechanical fixes.',
    base_fee: 800,
    emergency_surcharge: 400,
    enabled: true,
  },
];


const MAIN_TABS = [
  { key: 'all', label: 'All Requests' },
  { key: 'requested', label: 'Inbound SOS (Pending)' },
  { key: 'active', label: 'Active Field Rescues' },
  { key: 'completed', label: 'Resolved & Paid' },
  { key: 'settings', label: 'Roadside Services & Pricing' },
];

const ACTIVE_STEP_SUBOPTIONS = [
  { key: 'all_active', label: 'All Active Steps' },
  { key: 'dispatched', label: 'Step 2: Dispatched', step: 2 },
  { key: 'en_route', label: 'Step 3: En Route', step: 3 },
  { key: 'arrived', label: 'Step 4: Arrived On-Site', step: 4 },
  { key: 'in_progress', label: 'Step 5: Diagnostics & Repair', step: 5 }
];

const STEP_LABELS = {
  1: { text: 'Requested', color: 'bg-amber-100 text-amber-800' },
  2: { text: 'Dispatched', color: 'bg-blue-100 text-blue-800' },
  3: { text: 'En Route', color: 'bg-indigo-100 text-indigo-800' },
  4: { text: 'Arrived On-Site', color: 'bg-purple-100 text-purple-800' },
  5: { text: 'In Progress', color: 'bg-cyan-100 text-cyan-800' },
  6: { text: 'Completed', color: 'bg-emerald-100 text-emerald-800' }
};

const formatTimeMeta = (timestamp) => {
  if (!timestamp) return { exact: 'N/A', relative: '' };
  const date = new Date(timestamp);
  const exact = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const dateStr = date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  const diffMs = Date.now() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  let relative = '';
  if (diffMins < 1) relative = 'Just now';
  else if (diffMins < 60) relative = `${diffMins}m ago`;
  else {
    const diffHours = Math.floor(diffMins / 60);
    relative = `${diffHours}h ago`;
  }
  return { exact: `${dateStr}, ${exact}`, relative };
};

export default function ServiceCenterEmergencyConsole() {
  const { user } = useAuth();
  const userRole = String(user?.role || '').toUpperCase();
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(userRole);

  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') === 'settings' ? 'settings' : 'all';

  const [dispatches, setDispatches] = useState([]);
  const [centers, setCenters] = useState([]);
  const [selectedCenterFilter, setSelectedCenterFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  
  const [mainTab, setMainTab] = useState(initialTab);
  const [activeStepFilter, setActiveStepFilter] = useState('all_active'); 
  const [showCancelled, setShowCancelled] = useState(false); 
  const [searchTerm, setSearchTerm] = useState('');

  const [isCollapsedView, setIsCollapsedView] = useState(true);
  const [expandedIds, setExpandedIds] = useState(new Set());
  
  const [selectedDispatch, setSelectedDispatch] = useState(null);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [mechanicName, setMechanicName] = useState('');
  const [mechanicPhone, setMechanicPhone] = useState('');
  const [vanPlate, setVanPlate] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState('');

  const [emergencyServicesList, setEmergencyServicesList] = useState(DEFAULT_EMERGENCY_SERVICES);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsSavedMsg, setSettingsSavedMsg] = useState('');

  const [receiptModalOpen, setReceiptModalOpen] = useState(false);
  const [receiptDispatch, setReceiptDispatch] = useState(null);
  const [receiptForm, setReceiptForm] = useState({
    title: 'Roadside Diagnostic & Mechanical Rescue',
    labor_fee: 600,
    parts_fee: 0,
    notes: 'Checked vehicle on-site, replaced worn component and tested engine.'
  });
  const [receiptSubmitting, setReceiptSubmitting] = useState(false);
  const [receiptNotice, setReceiptNotice] = useState('');

  const toggleExpand = (id) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const expandAll = () => {
    setExpandedIds(new Set(dispatches.map(d => d.id)));
  };

  const collapseAll = () => {
    setExpandedIds(new Set());
  };

  const [myCenter, setMyCenter] = useState(null);
  const [togglingDispatch, setTogglingDispatch] = useState(false);

  useEffect(() => {
    serviceCentersAPI.getMine().then(data => {
      if (data) {
        setMyCenter(data);
        if (Array.isArray(data.emergency_services) && data.emergency_services.length > 0) {
          const merged = DEFAULT_EMERGENCY_SERVICES.map(def => {
            const found = data.emergency_services.find(s => (s.key || s.type) === def.key);
            return found ? { ...def, ...found } : def;
          });
          setEmergencyServicesList(merged);
        }
      }
    }).catch(() => {});
  }, []);

  const handleQuickToggleDispatch = async () => {
    if (!myCenter) return;
    try {
      setTogglingDispatch(true);
      const nextVal = myCenter.emergency_dispatch_enabled === false ? true : false;
      await serviceCentersAPI.updateMine({
        emergency_dispatch_enabled: nextVal
      });
      setMyCenter(prev => ({ ...prev, emergency_dispatch_enabled: nextVal }));
    } catch (err) {
      console.error('Failed to toggle emergency dispatch:', err);
    } finally {
      setTogglingDispatch(false);
    }
  };

  const handleToggleEmergencyService = (serviceKey) => {
    setEmergencyServicesList(prev =>
      prev.map(s => {
        if ((s.key || s.type) === serviceKey) {
          return { ...s, enabled: s.enabled === false ? true : false };
        }
        return s;
      })
    );
  };

  const handleEmergencyPriceChange = (serviceKey, field, val) => {
    const num = Math.max(0, parseInt(val, 10) || 0);
    setEmergencyServicesList(prev =>
      prev.map(s => {
        if ((s.key || s.type) === serviceKey) {
          return { ...s, [field]: num };
        }
        return s;
      })
    );
  };

  const handleResetEmergencyRates = () => {
    setEmergencyServicesList(DEFAULT_EMERGENCY_SERVICES);
  };

  const handleSaveEmergencyRates = async () => {
    setSettingsSaving(true);
    setSettingsSavedMsg('');
    try {
      await serviceCentersAPI.updateMine({
        emergency_dispatch_enabled: myCenter?.emergency_dispatch_enabled !== false,
        emergency_services: emergencyServicesList
      });
      setSettingsSavedMsg('Emergency services configuration and rates saved successfully!');
      setTimeout(() => setSettingsSavedMsg(''), 4000);
    } catch (err) {
      setSettingsSavedMsg(err.response?.data?.message || 'Failed to save emergency settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const openReceiptModal = (dispatch) => {
    setReceiptDispatch(dispatch);
    setReceiptForm({
      title: `${dispatch.title || dispatch.emergency_type || 'Roadside Rescue'} Repair`,
      labor_fee: dispatch.base_fee || 600,
      parts_fee: 0,
      notes: dispatch.description || 'On-site diagnostics and repair completed successfully.'
    });
    setReceiptModalOpen(true);
    setReceiptNotice('');
  };

  const handleIssueReceipt = async (e) => {
    e.preventDefault();
    if (!receiptDispatch) return;
    setReceiptSubmitting(true);
    try {
      const labor = Number(receiptForm.labor_fee) || 0;
      const parts = Number(receiptForm.parts_fee) || 0;
      const total = labor + parts;

      await paymentsAPI.createReceipt({
        user_id: receiptDispatch.user_id,
        vehicle_id: receiptDispatch.vehicle_id || null,
        service_center_id: receiptDispatch.service_center_id || myCenter?.id || null,
        booking_id: receiptDispatch.id,
        booking_type: 'emergency_dispatch',
        service_title: receiptForm.title,
        labor_fee: labor,
        parts_fee: parts,
        total_amount: total,
        notes: receiptForm.notes
      });

      setReceiptNotice('Service receipt successfully issued to vehicle owner dashboard!');
      setTimeout(() => {
        setReceiptModalOpen(false);
        setReceiptDispatch(null);
        setReceiptNotice('');
        loadQueue();
      }, 1500);
    } catch (err) {
      setReceiptNotice(err.response?.data?.message || 'Failed to issue service receipt');
    } finally {
      setReceiptSubmitting(false);
    }
  };

  useEffect(() => {
    serviceCentersAPI.getAll().then(res => {
      const raw = res.service_centers || res.centers || (Array.isArray(res) ? res : []);
      const unique = Array.from(new Map(raw.map(c => [String(c.id || c.service_center_id), c])).values());
      setCenters(unique);
    }).catch(() => {});
  }, []);

  const loadQueue = useCallback(async () => {
    try {
      setLoading(true);
      let backendStatus = 'all';
      if (showCancelled) {
        backendStatus = 'cancelled';
      } else if (mainTab === 'requested') {
        backendStatus = 'requested';
      } else if (mainTab === 'completed') {
        backendStatus = 'completed';
      } else if (mainTab === 'active') {
        backendStatus = activeStepFilter === 'all_active' ? 'active' : activeStepFilter;
      }

      const res = await emergencyAPI.getServiceCenterQueue({
        status: backendStatus,
        search: searchTerm,
        service_center_id: selectedCenterFilter,
        limit: 50
      });
      const list = res.dispatches || [];
      const filtered = (isAdmin && showCancelled) ? list : list.filter(d => d.status !== 'cancelled');
      setDispatches(filtered);
    } catch (err) {
      console.error('Failed to load emergency queue:', err);
    } finally {
      setLoading(false);
    }
  }, [mainTab, activeStepFilter, showCancelled, searchTerm, selectedCenterFilter, isAdmin]);

  useEffect(() => {
    loadQueue();
    const interval = setInterval(loadQueue, 20000);
    return () => clearInterval(interval);
  }, [loadQueue]);

  const handleAdvanceStep = async (dispatch) => {
    try {
      setActionLoading(true);
      setActionError('');
      const currentStep = Number(dispatch.progress_step) || (dispatch.status === 'requested' ? 1 : 2);
      const nextStep = Math.min(6, currentStep + 1);
      let nextStatus = 'dispatched';
      if (nextStep === 3) nextStatus = 'en_route';
      else if (nextStep === 4) nextStatus = 'arrived';
      else if (nextStep === 5) nextStatus = 'in_progress';
      else if (nextStep === 6) nextStatus = 'completed';

      const updatePayload = {
        progress_step: nextStep,
        status: nextStatus
      };

      if (nextStep === 2 && (!dispatch.mechanic_name || dispatch.mechanic_name.includes('Awaiting'))) {
        updatePayload.mechanic_name = `${dispatch.service_center_name || 'Workshop'} Emergency Unit`;
        updatePayload.vehicle_number = dispatch.vehicle_number || 'Rapid Emergency Van';
        updatePayload.mechanic_phone = dispatch.mechanic_phone || dispatch.service_center_phone || '+92 300 1234567';
      }

      await emergencyAPI.updateStatus(dispatch.id, updatePayload);
      await loadQueue();
    } catch (err) {
      console.error('Failed to advance step:', err);
      setActionError(err.response?.data?.message || 'Failed to update dispatch status');
    } finally {
      setActionLoading(false);
    }
  };

  const openAssignModal = (dispatch) => {
    setSelectedDispatch(dispatch);
    setMechanicName(dispatch.mechanic_name || '');
    setMechanicPhone(dispatch.mechanic_phone || '');
    setVanPlate(dispatch.vehicle_number || '');
    setActionError('');
    setShowAssignModal(true);
  };

  const handleSaveMechanic = async (e) => {
    e.preventDefault();
    if (!selectedDispatch) return;
    try {
      setActionLoading(true);
      setActionError('');
      await emergencyAPI.updateStatus(selectedDispatch.id, {
        mechanic_name: mechanicName,
        mechanic_phone: mechanicPhone,
        vehicle_number: vanPlate,
        progress_step: Math.max(2, selectedDispatch.progress_step || 2),
        status: selectedDispatch.status === 'requested' ? 'dispatched' : selectedDispatch.status
      });
      setShowAssignModal(false);
      setSelectedDispatch(null);
      await loadQueue();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to update technician assignment');
    } finally {
      setActionLoading(false);
    }
  };

  const openCancelModal = (dispatch) => {
    setSelectedDispatch(dispatch);
    setCancelReason('');
    setActionError('');
    setShowCancelModal(true);
  };

  const handleConfirmCancel = async (e) => {
    e.preventDefault();
    if (!selectedDispatch) return;
    try {
      setActionLoading(true);
      setActionError('');
      await emergencyAPI.cancelDispatch(selectedDispatch.id, cancelReason || 'Operation cancelled by workshop coordinator');
      setShowCancelModal(false);
      setSelectedDispatch(null);
      await loadQueue();
    } catch (err) {
      setActionError(err.response?.data?.message || 'Failed to cancel emergency request');
    } finally {
      setActionLoading(false);
    }
  };

  const activeRescuesCount = dispatches.filter(d => !['completed', 'cancelled', 'requested'].includes(d.status)).length;
  const pendingRequestsCount = dispatches.filter(d => d.status === 'requested').length;
  const completedCount = dispatches.filter(d => d.status === 'completed').length;
  const totalRevenue = dispatches
    .filter(d => d.status === 'completed')
    .reduce((acc, curr) => acc + Number(curr.total_fee || curr.total_amount || 0), 0);

  return (
    <div className="space-y-6">
      
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-slate-900 text-white p-6 rounded-3xl shadow-sm">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="p-2 bg-rose-500/20 text-rose-400 rounded-xl border border-rose-500/30">
              <Siren className="w-5 h-5 animate-pulse" />
            </span>
            <h1 className="text-xl font-extrabold tracking-tight">
              Roadside Emergency Operations Dispatch Console
            </h1>
            {isAdmin && (
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider bg-blue-500/20 text-blue-300 border border-blue-400/30">
                Admin Control
              </span>
            )}
          </div>
          <p className="text-xs text-slate-400 font-medium">
            Live operations dispatch console • Priority roadside assistance management
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsCollapsedView(!isCollapsedView)}
            className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              isCollapsedView 
                ? 'bg-blue-600 text-white shadow-xs' 
                : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
            }`}
            title="Toggle single-entry collapsed view with expandable details"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{isCollapsedView ? 'Compact Entries' : 'Expanded Cards'}</span>
          </button>

          <button
            type="button"
            onClick={loadQueue}
            disabled={loading}
            className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {myCenter && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-white border border-slate-200 rounded-2xl shadow-2xs">
          <div className="flex items-center gap-3">
            <span
              className={`w-3 h-3 rounded-full shrink-0 ${
                myCenter.emergency_dispatch_enabled !== false
                  ? 'bg-emerald-500 shadow-xs shadow-emerald-500/50 animate-pulse'
                  : 'bg-slate-400'
              }`}
            />
            <div>
              <div className="text-xs font-bold text-slate-900 flex items-center gap-2">
                <span>{myCenter.name}</span>
                <span
                  className={`text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full ${
                    myCenter.emergency_dispatch_enabled !== false
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {myCenter.emergency_dispatch_enabled !== false
                    ? 'SOS Dispatch Active'
                    : 'SOS Dispatch Paused'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {myCenter.emergency_dispatch_enabled !== false
                  ? 'Your workshop receives roadside emergency rescue orders from motorists nearby.'
                  : 'Emergency dispatch is paused. Your workshop is hidden from roadside requests.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={togglingDispatch}
              onClick={handleQuickToggleDispatch}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                myCenter.emergency_dispatch_enabled !== false
                  ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
              }`}
            >
              {togglingDispatch
                ? 'Updating...'
                : myCenter.emergency_dispatch_enabled !== false
                ? 'Pause Dispatch'
                : 'Turn On Dispatch'}
            </button>
            <button
              type="button"
              onClick={() => setMainTab('settings')}
              className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded-xl text-xs font-bold transition-colors cursor-pointer"
            >
              Customize Services & Rates
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Inbound SOS</span>
          <div className="text-2xl font-black text-amber-600 mt-1">
            {pendingRequestsCount}
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
            Awaiting acceptance
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Active Rescues</span>
          <div className="text-2xl font-black text-blue-600 mt-1">
            {activeRescuesCount}
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
            En route & in progress
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Resolved Rescues</span>
          <div className="text-2xl font-black text-emerald-600 mt-1">
            {completedCount}
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-0.5 block">
            Successfully closed & paid
          </span>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Settled Gross Volume</span>
          <div className="text-2xl font-black text-slate-900 mt-1">
            PKR {totalRevenue.toLocaleString()}
          </div>
          <span className="text-[11px] text-emerald-600 font-medium mt-0.5 block">
            Pre-authorized via Gateway
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-2xs space-y-3">
        
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by customer, @username, phone, plate, VIN, workshop, or address..."
              className="w-full pl-10 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-semibold text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={selectedCenterFilter}
              onChange={(e) => setSelectedCenterFilter(e.target.value)}
              className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Connected Workshops & Hubs</option>
              {centers.map((c) => (
                <option key={c.id || c.service_center_id} value={c.id || c.service_center_id}>
                  {c.name || c.center_name} ({c.city || 'Branch'})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100">
          <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
            {MAIN_TABS.map(tab => {
              const isTabActive = mainTab === tab.key && !showCancelled;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setMainTab(tab.key);
                    setShowCancelled(false);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-bold whitespace-nowrap transition-colors cursor-pointer ${
                    isTabActive
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            {isAdmin && (
              <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showCancelled}
                  onChange={(e) => {
                    setShowCancelled(e.target.checked);
                  }}
                  className="rounded border-slate-300 text-rose-600 focus:ring-rose-500"
                />
                <span className={showCancelled ? 'text-rose-600 font-extrabold' : 'text-slate-500'}>
                  Include Cancelled Requests
                </span>
              </label>
            )}

            {isCollapsedView && dispatches.length > 0 && (
              <div className="flex items-center gap-1 pl-2 border-l border-slate-200">
                <button
                  type="button"
                  onClick={expandAll}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Expand All
                </button>
                <button
                  type="button"
                  onClick={collapseAll}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-bold text-slate-700 cursor-pointer"
                >
                  Collapse All
                </button>
              </div>
            )}
          </div>
        </div>

        {(mainTab === 'active' || mainTab === 'all') && (
          <div className="flex items-center gap-2 pt-2 border-t border-slate-100 overflow-x-auto text-xs">
            <span className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider shrink-0 flex items-center gap-1">
              <span>Step Filter:</span>
            </span>
            <div className="flex items-center gap-1.5">
              {ACTIVE_STEP_SUBOPTIONS.map(sub => {
                const isSubActive = activeStepFilter === sub.key && mainTab === 'active';
                return (
                  <button
                    key={sub.key}
                    type="button"
                    onClick={() => {
                      setMainTab('active');
                      setActiveStepFilter(sub.key);
                      setShowCancelled(false);
                    }}
                    className={`px-2.5 py-1 rounded-lg font-bold text-[11px] whitespace-nowrap transition-colors cursor-pointer ${
                      isSubActive
                        ? 'bg-blue-600 text-white shadow-xs'
                        : 'bg-slate-100 hover:bg-slate-200 text-slate-600'
                    }`}
                  >
                    {sub.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

      </div>

      {mainTab === 'settings' ? (
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-xs space-y-6 animate-fadeIn">
          <div className="border-b border-slate-100 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-xl bg-rose-100 text-rose-600">
                  <Siren className="w-5 h-5" />
                </span>
                <h2 className="text-lg font-black text-slate-900">
                  Emergency Roadside Dispatch (SOS) & Pricing
                </h2>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Configure incoming roadside rescue orders, toggle dispatch availability, and customize service pricing.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetEmergencyRates}
                className="px-3 py-2 rounded-xl text-xs font-bold text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Standard Rates</span>
              </button>
              <button
                type="button"
                onClick={handleSaveEmergencyRates}
                disabled={settingsSaving}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{settingsSaving ? 'Saving Rates...' : 'Save Emergency Rates'}</span>
              </button>
            </div>
          </div>

          {settingsSavedMsg && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{settingsSavedMsg}</span>
            </div>
          )}

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-slate-900">
                Accept Roadside Emergency Requests
              </div>
              <div className="text-[11px] text-slate-500 leading-snug">
                {myCenter?.emergency_dispatch_enabled !== false
                  ? 'Your workshop is listed for stranded motorists in your area. You can receive priority mobile mechanic and tow orders.'
                  : 'Emergency dispatch is disabled. Motorists will not see your workshop in roadside assistance options.'}
              </div>
            </div>
            <button
              type="button"
              onClick={handleQuickToggleDispatch}
              disabled={togglingDispatch}
              className="shrink-0 flex items-center gap-1.5 text-sm font-bold text-slate-700 cursor-pointer"
            >
              {myCenter?.emergency_dispatch_enabled !== false ? (
                <ToggleRight className="w-9 h-9 text-rose-600 transition-transform" />
              ) : (
                <ToggleLeft className="w-9 h-9 text-slate-400 transition-transform" />
              )}
            </button>
          </div>

          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Roadside Services & Custom Pricing
              </h3>
              <p className="text-[11px] text-slate-500">
                Toggle specific services you support and adjust base labor and emergency surcharge fees.
              </p>
            </div>

            <div className="space-y-3">
              {emergencyServicesList.map((svc) => {
                const svcKey = svc.key || svc.type;
                const isEnabled = svc.enabled !== false;
                const baseVal = Number(svc.base_fee || 0);
                const surchargeVal = Number(svc.emergency_surcharge || 0);
                const subtotal = baseVal + surchargeVal;

                return (
                  <div
                    key={`emerg-console-cfg-${svcKey}`}
                    className={`p-4 rounded-2xl border transition-all ${
                      isEnabled
                        ? 'bg-white border-slate-200 shadow-2xs'
                        : 'bg-slate-50/70 border-slate-200 opacity-60'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => handleToggleEmergencyService(svcKey)}
                          className="cursor-pointer"
                        >
                          {isEnabled ? (
                            <ToggleRight className="w-7 h-7 text-rose-600" />
                          ) : (
                            <ToggleLeft className="w-7 h-7 text-slate-400" />
                          )}
                        </button>
                        <div>
                          <span className="text-xs font-extrabold text-slate-900">
                            {svc.title}
                          </span>
                          <span className={`text-[10px] ml-2 font-bold px-2 py-0.5 rounded-full ${
                            isEnabled ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-100 text-slate-500'
                          }`}>
                            {isEnabled ? 'Active' : 'Offered: No'}
                          </span>
                        </div>
                      </div>
                      <div className="text-right">
                        <span className="text-xs font-black text-slate-900">
                          Total: PKR {subtotal.toLocaleString()}
                        </span>
                      </div>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-2 mb-3">
                      {svc.description}
                    </p>

                    {isEnabled && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Base Labor / Diagnostic (PKR)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={svc.base_fee}
                            onChange={(e) =>
                              handleEmergencyPriceChange(svcKey, 'base_fee', e.target.value)
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500 mb-1">
                            Emergency Surcharge (PKR)
                          </label>
                          <input
                            type="number"
                            min="0"
                            step="50"
                            value={svc.emergency_surcharge}
                            onChange={(e) =>
                              handleEmergencyPriceChange(svcKey, 'emergency_surcharge', e.target.value)
                            }
                            className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs font-semibold text-slate-800 focus:outline-none focus:border-rose-500"
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={handleSaveEmergencyRates}
                disabled={settingsSaving}
                className="px-5 py-2.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{settingsSaving ? 'Saving Rates...' : 'Save Emergency Rates & Availability'}</span>
              </button>
            </div>
          </div>
        </div>
      ) : loading ? (
        <div className="py-16 text-center text-slate-400 space-y-2">
          <RefreshCw className="w-6 h-6 animate-spin mx-auto text-blue-600" />
          <p className="text-xs font-semibold">Synchronizing emergency dispatch queue...</p>
        </div>
      ) : dispatches.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-2">
          <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
          <h3 className="text-sm font-extrabold text-slate-900">Queue is Clear</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {searchTerm || showCancelled
              ? 'No emergency dispatches match the specified filter or search criteria.' 
              : 'There are currently no active emergency requests matching this view.'}
          </p>
        </div>
      ) : isCollapsedView ? (
        <div className="space-y-2.5">
          {dispatches.map((dispatch, idx) => {
            const isExpanded = expandedIds.has(dispatch.id);
            const step = dispatch.progress_step || (dispatch.status === 'requested' ? 1 : 2);
            const stepInfo = STEP_LABELS[step] || STEP_LABELS[2];
            const isFinished = ['completed', 'cancelled'].includes(dispatch.status);
            const totalFee = Number(dispatch.total_fee || dispatch.total_amount || 0);
            const timeMeta = formatTimeMeta(dispatch.created_at);

            return (
              <div 
                key={`dispatch-row-${dispatch.id || idx}`}
                className="bg-white rounded-2xl border border-slate-200 shadow-2xs transition-all overflow-hidden hover:border-slate-300"
              >
                <div 
                  onClick={() => toggleExpand(dispatch.id)}
                  className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 cursor-pointer select-none hover:bg-slate-50/70 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <button
                      type="button"
                      className="text-slate-400 hover:text-slate-600 p-1 rounded-lg hover:bg-slate-100 transition-colors"
                      aria-label={isExpanded ? 'Collapse entry' : 'Expand entry'}
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4 text-blue-600" /> : <ChevronDown className="w-4 h-4" />}
                    </button>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${stepInfo.color}`}>
                        Step {step}/6 • {stepInfo.text}
                      </span>
                      {dispatch.status === 'cancelled' && (
                        <span className="px-2 py-0.5 rounded-lg text-[10px] font-bold bg-rose-100 text-rose-800">
                          Cancelled
                        </span>
                      )}
                    </div>

                    <div className="truncate">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900 truncate">
                          {dispatch.title || dispatch.emergency_type || 'Roadside Assistance'}
                        </span>
                        <span className="text-[11px] font-mono font-bold text-slate-400 shrink-0">
                          #{dispatch.id.slice(0, 8).toUpperCase()}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600">
                    
                    <div className="flex items-center gap-1.5 shrink-0 text-slate-500 bg-slate-100 px-2.5 py-1 rounded-xl">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-semibold">{timeMeta.exact}</span>
                      {timeMeta.relative && (
                        <span className="text-slate-400 font-normal">({timeMeta.relative})</span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 bg-blue-50 text-blue-900 border border-blue-100 px-2.5 py-1 rounded-xl">
                      <Building2 className="w-3.5 h-3.5 text-blue-600" />
                      <span className="font-extrabold">{dispatch.service_center_name || 'Emergency Dispatch Unit'}</span>
                    </div>

                    <div className="hidden lg:flex items-center gap-2 shrink-0 text-slate-700">
                      <span className="font-bold">
                        {dispatch.customer_first_name ? `${dispatch.customer_first_name} ${dispatch.customer_last_name || ''}` : 'Vehicle Owner'}
                        {dispatch.customer_username ? ` (@${dispatch.customer_username})` : ''}
                      </span>
                      <span className="text-slate-300">•</span>
                      <span className="font-medium text-slate-600">
                        {dispatch.vehicle_year || ''} {dispatch.vehicle_make || ''} {dispatch.vehicle_model || ''}
                      </span>
                    </div>

                    <div className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs font-black shrink-0">
                      PKR {totalFee.toLocaleString()}
                    </div>
                  </div>
                </div>

                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-slate-100 bg-slate-50/40 space-y-4">
                    
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs pt-2">
                      
                      <div className="space-y-2 p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Customer & Vehicle Particulars
                        </span>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Car className="w-3.5 h-3.5 text-blue-600" />
                          <span>
                            {dispatch.vehicle_year || 2021} {dispatch.vehicle_make || 'Toyota'} {dispatch.vehicle_model || 'Corolla'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono">
                          Plate: <span className="font-bold text-slate-900 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">{dispatch.vehicle_plate || dispatch.vehicle_registration || 'N/A'}</span>
                          {dispatch.vehicle_vin && (
                            <span className="ml-2 text-slate-400">VIN: {dispatch.vehicle_vin}</span>
                          )}
                        </div>
                        <div className="pt-1 flex items-center justify-between text-slate-700">
                          <div>
                            <span className="font-bold">{dispatch.customer_first_name ? `${dispatch.customer_first_name} ${dispatch.customer_last_name || ''}` : 'Vehicle Owner'}</span>
                            {dispatch.customer_username && (
                              <span className="text-blue-600 font-semibold block text-[10px]">@{dispatch.customer_username}</span>
                            )}
                          </div>
                          {(dispatch.customer_phone || dispatch.customer_user_phone) && (
                            <a 
                              href={`tel:${dispatch.customer_phone || dispatch.customer_user_phone}`}
                              className="px-2.5 py-1 rounded bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold text-[10px] flex items-center gap-1 transition-colors"
                            >
                              <PhoneCall className="w-2.5 h-2.5" />
                              <span>Call</span>
                            </a>
                          )}
                        </div>
                      </div>

                      <div className="space-y-2 p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                          Breakdown Location & Dispatch Hub
                        </span>
                        <div className="text-slate-800 font-medium flex items-start gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                          <span className="leading-snug">
                            {dispatch.customer_address || 'Roadside breakdown point'}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Distance: <span className="font-bold text-slate-900">{dispatch.distance_km || 3.5} km</span> from {dispatch.service_center_name || 'Workshop Hub'}
                        </div>
                        {dispatch.customer_lat && dispatch.customer_lng && (
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${dispatch.customer_lat},${dispatch.customer_lng}`}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-block text-[11px] font-bold text-blue-600 hover:underline pt-0.5"
                          >
                            Open Google Maps Navigation &rarr;
                          </a>
                        )}
                      </div>

                      <div className="space-y-2 p-3.5 rounded-xl bg-white border border-slate-200 shadow-2xs">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                            Assigned Field Unit
                          </span>
                          {!isFinished && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openAssignModal(dispatch);
                              }}
                              className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                            >
                              Reassign
                            </button>
                          )}
                        </div>
                        <div className="font-bold text-slate-900 flex items-center gap-1.5">
                          <Wrench className="w-3.5 h-3.5 text-blue-600" />
                          <span>{dispatch.mechanic_name || 'Awaiting Assignment'}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Van: <span className="font-semibold text-slate-700">{dispatch.vehicle_number || 'Mobile Rescue Unit'}</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Phone: <span className="font-semibold text-slate-700">{dispatch.mechanic_phone || 'N/A'}</span>
                        </div>
                      </div>

                    </div>

                    {!isFinished && (
                      <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200">
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          <span>ETA: ~{dispatch.estimated_eta_minutes || 15} mins</span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openCancelModal(dispatch);
                            }}
                            disabled={actionLoading}
                            className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                          >
                            Cancel Dispatch
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openReceiptModal(dispatch);
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Issue Service Bill</span>
                          </button>

                          {step < 6 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleAdvanceStep(dispatch);
                              }}
                              disabled={actionLoading}
                              className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                            >
                              <span>
                                {step === 1 ? 'Accept & Dispatch Unit' : (step === 2 ? 'Mark En Route' : (step === 3 ? 'Confirm On-Site Arrival' : (step === 4 ? 'Begin Diagnostics' : 'Complete Rescue & Sign off')))}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                  </div>
                )}

              </div>
            );
          })}
        </div>
      ) : (
        <div className="space-y-4">
          {dispatches.map((dispatch, idx) => {
            const step = dispatch.progress_step || (dispatch.status === 'requested' ? 1 : 2);
            const stepInfo = STEP_LABELS[step] || STEP_LABELS[2];
            const isFinished = ['completed', 'cancelled'].includes(dispatch.status);
            const totalFee = Number(dispatch.total_fee || dispatch.total_amount || 0);
            const timeMeta = formatTimeMeta(dispatch.created_at);

            return (
              <div 
                key={`dispatch-card-${dispatch.id || idx}-${idx}`}
                className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:border-slate-300 transition-all space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2">
                    <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600 border border-rose-100">
                      <Siren className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-slate-900">
                          {dispatch.title || dispatch.emergency_type || 'Roadside Assistance'}
                        </span>
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${stepInfo.color}`}>
                          Step {step}/6 • {stepInfo.text}
                        </span>
                        {dispatch.status === 'cancelled' && (
                          <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase bg-rose-100 text-rose-800">
                            Cancelled
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        <span>Incident ID: #{dispatch.id.slice(0, 8).toUpperCase()}</span>
                        <span>•</span>
                        <span>{timeMeta.exact} ({timeMeta.relative})</span>
                        <span>•</span>
                        <span className="text-blue-600 font-bold">{dispatch.service_center_name || 'Emergency Dispatch Unit'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 sm:text-right">
                    <div className="px-3 py-1 bg-emerald-50 text-emerald-800 rounded-xl border border-emerald-200 text-xs font-black">
                      PKR {totalFee.toLocaleString()} (PAID)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  
                  <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Vehicle & Customer
                    </span>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Car className="w-3.5 h-3.5 text-blue-600" />
                      <span>
                        {dispatch.vehicle_year || 2021} {dispatch.vehicle_make || 'Toyota'} {dispatch.vehicle_model || 'Corolla'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-mono">
                      Plate: <span className="font-bold text-slate-900 bg-white px-1.5 py-0.5 rounded border border-slate-200">{dispatch.vehicle_plate || dispatch.vehicle_registration || 'N/A'}</span>
                    </div>
                    <div className="pt-1 flex items-center justify-between text-slate-700">
                      <div>
                        <span className="font-semibold">{dispatch.customer_first_name ? `${dispatch.customer_first_name} ${dispatch.customer_last_name || ''}` : 'Vehicle Owner'}</span>
                        {dispatch.customer_username && (
                          <span className="text-blue-600 font-semibold block text-[10px]">@{dispatch.customer_username}</span>
                        )}
                      </div>
                      {(dispatch.customer_phone || dispatch.customer_user_phone) && (
                        <a 
                          href={`tel:${dispatch.customer_phone || dispatch.customer_user_phone}`}
                          className="px-2 py-0.5 rounded bg-blue-100 hover:bg-blue-200 text-blue-800 font-bold text-[10px] flex items-center gap-1 transition-colors"
                        >
                          <PhoneCall className="w-2.5 h-2.5" />
                          <span>Call</span>
                        </a>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Breakdown Location
                    </span>
                    <div className="text-slate-800 font-medium flex items-start gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-rose-600 shrink-0 mt-0.5" />
                      <span className="leading-snug">
                        {dispatch.customer_address || 'Roadside breakdown point'}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Distance: <span className="font-bold text-slate-900">{dispatch.distance_km || 3.5} km</span> from {dispatch.service_center_name || 'Workshop Hub'}
                    </div>
                    {dispatch.customer_lat && dispatch.customer_lng && (
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${dispatch.customer_lat},${dispatch.customer_lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block text-[11px] font-bold text-blue-600 hover:underline pt-0.5"
                      >
                        Open Navigation Directions &rarr;
                      </a>
                    )}
                  </div>

                  <div className="space-y-1.5 p-3 rounded-xl bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                        Assigned Unit
                      </span>
                      {!isFinished && (
                        <button
                          type="button"
                          onClick={() => openAssignModal(dispatch)}
                          className="text-[10px] font-bold text-blue-600 hover:underline cursor-pointer"
                        >
                          Reassign
                        </button>
                      )}
                    </div>
                    <div className="font-bold text-slate-900 flex items-center gap-1.5">
                      <Wrench className="w-3.5 h-3.5 text-blue-600" />
                      <span>{dispatch.mechanic_name || 'Awaiting Assignment'}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Van: <span className="font-semibold text-slate-700">{dispatch.vehicle_number || 'Rapid Rescue Van'}</span>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      Phone: <span className="font-semibold text-slate-700">{dispatch.mechanic_phone || 'N/A'}</span>
                    </div>
                  </div>

                </div>

                {!isFinished && (
                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                      <span>ETA: ~{dispatch.estimated_eta_minutes || 15} mins</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openCancelModal(dispatch)}
                        disabled={actionLoading}
                        className="px-3 py-1.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer"
                      >
                        Cancel Dispatch
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openReceiptModal(dispatch);
                        }}
                        className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        <span>Issue Service Bill</span>
                      </button>

                      {step < 6 && (
                        <button
                          type="button"
                          onClick={() => handleAdvanceStep(dispatch)}
                          disabled={actionLoading}
                          className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
                        >
                          <span>
                            {step === 1 ? 'Accept & Dispatch Unit' : (step === 2 ? 'Mark En Route' : (step === 3 ? 'Confirm On-Site Arrival' : (step === 4 ? 'Begin Diagnostics' : 'Complete Rescue & Sign off')))}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}

      {showAssignModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900">Assign Field Mechanic Unit</h3>
              <button 
                type="button" 
                onClick={() => setShowAssignModal(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                Close
              </button>
            </div>

            <form onSubmit={handleSaveMechanic} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-900 mb-1">Dispatcher / Technician Name</label>
                <input
                  type="text"
                  value={mechanicName}
                  onChange={(e) => setMechanicName(e.target.value)}
                  placeholder="e.g. Asif Raza (Field Mechanic)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-900 mb-1">Dispatcher / Unit Direct Phone</label>
                <input
                  type="text"
                  value={mechanicPhone}
                  onChange={(e) => setMechanicPhone(e.target.value)}
                  placeholder="e.g. +92 300 1234567"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div>
                <label className="block font-bold text-slate-900 mb-1">Service Vehicle Description & Plate</label>
                <input
                  type="text"
                  value={vanPlate}
                  onChange={(e) => setVanPlate(e.target.value)}
                  placeholder="e.g. Toyota Hilux Mobile Unit (ICT-4921)"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                >
                  {actionLoading ? 'Saving...' : 'Save Unit Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showCancelModal && selectedDispatch && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Recall / Cancel Dispatch</h3>
                <p className="text-xs text-slate-500">Dispatch #{selectedDispatch.id?.slice(0, 8)}</p>
              </div>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold">
                {actionError}
              </div>
            )}

            <form onSubmit={handleConfirmCancel} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Cancellation Reason</label>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="e.g. Assistance resolved / Mobile unit recalled"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-medium focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCancelModal(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs"
                >
                  Keep Active
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-xs"
                >
                  {actionLoading ? 'Cancelling...' : 'Confirm Recall / Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {receiptModalOpen && receiptDispatch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white w-full max-w-md rounded-2xl border border-slate-200 p-6 shadow-xl space-y-4 animate-fadeIn">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600">
                  <FileText className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-sm font-extrabold text-slate-900">Issue Repair Service Bill</h3>
                  <p className="text-[11px] text-slate-500">Bill will be sent directly to customer dashboard for instant payment</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setReceiptModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ✕
              </button>
            </div>

            {receiptNotice && (
              <div className={`p-3 rounded-xl text-xs font-semibold ${
                receiptNotice.includes('successfully') ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-rose-50 text-rose-800 border border-rose-200'
              }`}>
                {receiptNotice}
              </div>
            )}

            <form onSubmit={handleIssueReceipt} className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Service / Repair Description</label>
                <input
                  type="text"
                  value={receiptForm.title}
                  onChange={(e) => setReceiptForm({ ...receiptForm, title: e.target.value })}
                  placeholder="e.g. Alternator Replacement & Terminal Re-wiring"
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Labor / Diagnostic Fee (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    value={receiptForm.labor_fee}
                    onChange={(e) => setReceiptForm({ ...receiptForm, labor_fee: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Parts & Hardware (PKR)</label>
                  <input
                    type="number"
                    min="0"
                    value={receiptForm.parts_fee}
                    onChange={(e) => setReceiptForm({ ...receiptForm, parts_fee: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                    required
                  />
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between font-bold">
                <span className="text-slate-600">Total Bill Amount:</span>
                <span className="text-sm font-black text-emerald-700">
                  PKR {(Number(receiptForm.labor_fee || 0) + Number(receiptForm.parts_fee || 0)).toLocaleString()}
                </span>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Technician Notes / Parts Replaced</label>
                <textarea
                  rows="2"
                  value={receiptForm.notes}
                  onChange={(e) => setReceiptForm({ ...receiptForm, notes: e.target.value })}
                  placeholder="Details of parts installed and warranty terms..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-900 font-medium focus:outline-none focus:border-blue-500"
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReceiptModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-slate-600 hover:bg-slate-100 font-bold text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={receiptSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{receiptSubmitting ? 'Issuing Bill...' : 'Send Bill to Customer'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
}
