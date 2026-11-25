import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Car,
  ArrowRightLeft,
  Search,
  UserCheck,
  ShieldCheck,
  Check,
  Copy,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  CheckCircle2,
  Clock,
  ArrowRight,
  FileText,
  Sparkles,
  X,
  Key,
  RefreshCw,
  User,
  Gauge,
  Fuel,
  Hash,
  ShieldAlert,
  HelpCircle
} from 'lucide-react';
import { vehiclesAPI } from '../vehiclesAPI';
import { usersAPI } from '../../users/usersAPI';
import { getFullName } from '../../../utils/nameUtils';
import PendingTransfers from '../components/PendingTransfers';

export default function TransferVehicle() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useSelector((state) => state.auth);

  const searchParams = new URLSearchParams(location.search);
  const initialTab = searchParams.get('tab') === 'pending' ? 'pending' : 'transfer';
  const [activeTab, setActiveTab] = useState(initialTab);
  const [pendingCount, setPendingCount] = useState(0);


  useEffect(() => {
    vehiclesAPI.getPendingTransfers().then(res => {
      const count = res?.total || res?.transfers?.length || 0;
      setPendingCount(count);
      if (count > 0 && searchParams.get('tab') === 'pending') {
        setActiveTab('pending');
      }
    }).catch(() => { });
  }, [location.search]);

  const isStaffOrAdmin = ['ADMIN', 'SERVICE_CENTER'].includes(String(user?.role || '').toUpperCase());
  const [step, setStep] = useState(1);

  const [vehicleSelectionMode, setVehicleSelectionMode] = useState('garage'); 
  const [myVehicles, setMyVehicles] = useState([]);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [garageSearch, setGarageSearch] = useState('');
  const [vinInput, setVinInput] = useState('');
  const [searchingVin, setSearchingVin] = useState(false);
  const [selectedVehicle, setSelectedVehicle] = useState(null);

  const [recipientQuery, setRecipientQuery] = useState('');
  const [searchingRecipient, setSearchingRecipient] = useState(false);
  const [recipientUser, setRecipientUser] = useState(null);
  const [transferReason, setTransferReason] = useState('Private Sale');
  const [customReason, setCustomReason] = useState('');
  const [transferNotes, setTransferNotes] = useState('');

  const [agreeTerms, setAgreeTerms] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [copiedVin, setCopiedVin] = useState(null);

  const fetchMyVehicles = useCallback(async () => {
    setLoadingVehicles(true);
    try {
      const data = await vehiclesAPI.getAll({ limit: 50, owner_id: user?.id });
      let list = Array.isArray(data?.vehicles) ? data.vehicles : (Array.isArray(data) ? data : []);
      list = list.filter(v => {
        const isUserOwned = !user?.id || String(v.owner_id) === String(user.id) || String(v.current_owner_id) === String(user.id);
        return isUserOwned && !v.is_deleted && v.status !== 'transferred_out' && v.status !== 'scrapped';
      });
      setMyVehicles(list);

      if (location.state?.vehicle) {
        const v = location.state.vehicle;
        if (!user?.id || String(v.owner_id) === String(user.id) || String(v.current_owner_id) === String(user.id)) {
          setSelectedVehicle(v);
          setStep(2);
        }
      } else if (location.state?.vehicleId) {
        const found = list.find(v => String(v.id) === String(location.state.vehicleId));
        if (found) {
          setSelectedVehicle(found);
          setStep(2);
        }
      }
    } catch {
      setMyVehicles([]);
    } finally {
      setLoadingVehicles(false);
    }
  }, [location.state, user?.id]);

  useEffect(() => {
    fetchMyVehicles();
  }, [fetchMyVehicles]);

  const filteredGarageVehicles = useMemo(() => {
    if (!garageSearch.trim()) return myVehicles;
    const q = garageSearch.toLowerCase();
    return myVehicles.filter(v =>
      (v.make && v.make.toLowerCase().includes(q)) ||
      (v.model && v.model.toLowerCase().includes(q)) ||
      (v.license_plate && v.license_plate.toLowerCase().includes(q)) ||
      (v.vin && v.vin.toLowerCase().includes(q))
    );
  }, [myVehicles, garageSearch]);

  const handleFindVehicleByVin = async (e) => {
    if (e) e.preventDefault();
    const cleanVin = vinInput.trim();
    if (!cleanVin) {
      setErrorMessage('Please enter a valid VIN (Vehicle Identification Number).');
      return;
    }
    setSearchingVin(true);
    setErrorMessage('');
    try {
      const data = await vehiclesAPI.getAll({ vin: cleanVin, limit: 1 });
      const found = data.vehicles?.[0] || data[0];
      if (!found) {
        setErrorMessage(`No vehicle registered with VIN "${cleanVin}".`);
        setSelectedVehicle(null);
      } else {
        const isUserOwned = !user?.id || String(found.owner_id) === String(user.id) || String(found.current_owner_id) === String(user.id);
        if (!isUserOwned) {
          setErrorMessage('You can only transfer vehicles currently registered to your account.');
          setSelectedVehicle(null);
        } else {
          setSelectedVehicle(found);
        }
      }
    } catch (err) {
      setErrorMessage(err.response?.data?.error || err.response?.data?.message || 'Failed to locate vehicle by VIN.');
      setSelectedVehicle(null);
    } finally {
      setSearchingVin(false);
    }
  };

  const handleFindRecipient = async (e) => {
    if (e) e.preventDefault();
    const query = recipientQuery.trim().replace(/^@/, '');
    if (!query) {
      setErrorMessage("Please enter the recipient's username or email.");
      return;
    }
    setSearchingRecipient(true);
    setErrorMessage('');
    setRecipientUser(null);

    try {
      const foundUser = await usersAPI.getById(query);
      if (!foundUser) {
        setErrorMessage(`No user account found matching "${recipientQuery}". Please check the username or email.`);
        return;
      }
      if (foundUser.id === user?.id) {
        setErrorMessage('You cannot transfer a vehicle to yourself. Please enter another AutoTrack user.');
        return;
      }
      setRecipientUser(foundUser);
    } catch (err) {
      setErrorMessage(err.response?.data?.message || 'Recipient not found. Please check the username or email.');
      setRecipientUser(null);
    } finally {
      setSearchingRecipient(false);
    }
  };

  const handleCopyVin = (vinToCopy) => {
    if (!vinToCopy) return;
    navigator.clipboard.writeText(vinToCopy);
    setCopiedVin(vinToCopy);
    setTimeout(() => setCopiedVin(null), 2500);
  };

  const handleExecuteTransfer = async () => {
    if (!selectedVehicle || !recipientUser) {
      setErrorMessage('Missing vehicle or recipient details.');
      return;
    }
    if (!agreeTerms) {
      setErrorMessage('Please acknowledge and confirm the ownership transfer statement.');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');
    setSuccessMessage('');

    const finalReason = transferReason === 'Other' && customReason.trim()
      ? customReason.trim()
      : transferReason;

    try {
      await vehiclesAPI.transferVehicle(selectedVehicle.id, {
        to_user_id: recipientUser.id,
        transfer_reason: finalReason,
        notes: transferNotes.trim() || undefined
      });

      setSuccessMessage(`Vehicle title transfer successfully executed to ${getFullName(recipientUser)}!`);

      setTimeout(() => {
        navigate('/dashboard/vehicles');
      }, 2500);
    } catch (err) {
      setErrorMessage(err.response?.data?.error || err.response?.data?.message || 'Failed to complete ownership transfer.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">

      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <Link
                to="/dashboard/vehicles"
                className="p-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 transition-colors"
                title="Back to Vehicles"
              >
                <ChevronLeft className="w-4 h-4" />
              </Link>
              <span className="p-1.5 rounded-xl bg-blue-50 text-blue-700">
                <ArrowRightLeft className="w-5 h-5" />
              </span>
              <h1 className="text-xl font-black text-slate-900 tracking-tight">
                Transfer Car Ownership
              </h1>
            </div>
            <p className="text-xs text-slate-500 mt-1 pl-8">
              Easily transfer a car to a new owner using their username or account.
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl shrink-0 self-start sm:self-auto">
            <button
              onClick={() => setActiveTab('transfer')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${activeTab === 'transfer'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              Start Transfer
            </button>
            <button
              onClick={() => setActiveTab('pending')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${activeTab === 'pending'
                  ? 'bg-white text-blue-700 shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
                }`}
            >
              <span>Pending Transfers</span>
              {pendingCount > 0 && (
                <span className="px-1.5 py-0.2 bg-amber-500 text-white rounded-full text-[10px] font-black animate-pulse">
                  {pendingCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>

      {pendingCount > 0 && activeTab !== 'pending' && (
        <div className="bg-amber-50 border-2 border-amber-300 rounded-2xl p-4 text-amber-900 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <p className="text-sm font-black text-amber-950">
                Action Required: You have {pendingCount} Pending Vehicle Ownership Transfer{pendingCount > 1 ? 's' : ''}!
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                A vehicle title transfer proposal has been submitted to your account. Review the vehicle details and accept title ownership.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('pending')}
            className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
          >
            <span>Review Pending Transfer</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}

      {activeTab === 'pending' && (
        <PendingTransfers onCountChange={setPendingCount} />
      )}

      {activeTab === 'transfer' && (
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs">
            <div className="grid grid-cols-3 gap-2 relative">
              <button
                type="button"
                onClick={() => setStep(1)}
                className={`flex items-center gap-2 p-2 rounded-xl transition-all text-left cursor-pointer ${step === 1
                    ? 'bg-blue-50/80 border border-blue-200 text-blue-900'
                    : step > 1
                      ? 'hover:bg-slate-50 text-emerald-700'
                      : 'text-slate-400 opacity-60'
                  }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${step === 1
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : step > 1
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}>
                  {step > 1 ? <Check className="w-4 h-4" /> : '1'}
                </div>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">Select Vehicle</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {selectedVehicle ? `${selectedVehicle.make} ${selectedVehicle.model}` : 'Garage or VIN'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => selectedVehicle && setStep(2)}
                disabled={!selectedVehicle}
                className={`flex items-center gap-2 p-2 rounded-xl transition-all text-left ${!selectedVehicle ? 'opacity-40 cursor-not-allowed text-slate-400' : 'cursor-pointer'
                  } ${step === 2
                    ? 'bg-blue-50/80 border border-blue-200 text-blue-900'
                    : step > 2
                      ? 'hover:bg-slate-50 text-emerald-700'
                      : 'text-slate-400'
                  }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${step === 2
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : step > 2
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 text-slate-600'
                  }`}>
                  {step > 2 ? <Check className="w-4 h-4" /> : '2'}
                </div>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">New Owner</p>
                  <p className="text-[10px] text-slate-500 truncate">
                    {recipientUser ? getFullName(recipientUser) : 'Recipient verification'}
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => selectedVehicle && recipientUser && setStep(3)}
                disabled={!selectedVehicle || !recipientUser}
                className={`flex items-center gap-2 p-2 rounded-xl transition-all text-left ${!selectedVehicle || !recipientUser ? 'opacity-40 cursor-not-allowed text-slate-400' : 'cursor-pointer'
                  } ${step === 3
                    ? 'bg-blue-50/80 border border-blue-200 text-blue-900'
                    : 'text-slate-400'
                  }`}
              >
                <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${step === 3
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'bg-slate-200 text-slate-600'
                  }`}>
                  3
                </div>
                <div className="hidden sm:block min-w-0">
                  <p className="text-xs font-bold leading-tight truncate">Review & Sign</p>
                  <p className="text-[10px] text-slate-500 truncate">Confirm title handover</p>
                </div>
              </button>

            </div>
          </div>

          {errorMessage && (
            <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 text-rose-800 flex items-start gap-3 shadow-2xs">
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold text-rose-900">Notice</p>
                <p className="mt-0.5">{errorMessage}</p>
              </div>
              <button
                onClick={() => setErrorMessage('')}
                className="ml-auto text-rose-400 hover:text-rose-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {successMessage && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 text-emerald-800 flex items-start gap-3 shadow-2xs">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-emerald-900">Transfer Completed Successfully</p>
                <p className="text-xs mt-1 text-emerald-700">{successMessage}</p>
                <p className="text-[11px] text-emerald-600 mt-2 font-medium">
                  Redirecting back to your vehicle fleet...
                </p>
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                    <Car className="w-5 h-5 text-blue-600" />
                    Step 1: Choose Vehicle to Transfer
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {isStaffOrAdmin ? 'Select a vehicle registered in garage or look up by VIN.' : 'Select the vehicle from your garage that you want to transfer.'}
                  </p>
                </div>

                {isStaffOrAdmin && (
                  <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setVehicleSelectionMode('garage')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${vehicleSelectionMode === 'garage'
                          ? 'bg-white text-blue-700 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      Garage ({myVehicles.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVehicleSelectionMode('vin')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors cursor-pointer ${vehicleSelectionMode === 'vin'
                          ? 'bg-white text-blue-700 shadow-2xs'
                          : 'text-slate-600 hover:text-slate-900'
                        }`}
                    >
                      Search by VIN
                    </button>
                  </div>
                )}
              </div>

              {vehicleSelectionMode === 'garage' && (
                <div className="space-y-4">
                  {myVehicles.length > 3 && (
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="Search your vehicles by make, model, plate, or VIN..."
                        value={garageSearch}
                        onChange={(e) => setGarageSearch(e.target.value)}
                        className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white transition-all"
                      />
                    </div>
                  )}

                  {loadingVehicles ? (
                    <div className="py-12 text-center">
                      <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
                      <p className="text-xs text-slate-500">Loading your registered vehicles...</p>
                    </div>
                  ) : filteredGarageVehicles.length === 0 ? (
                    <div className="text-center py-10 border-2 border-dashed border-slate-200 rounded-2xl p-6">
                      <Car className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p className="text-sm font-bold text-slate-700">No matching vehicles found</p>
                      <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                        {myVehicles.length === 0
                          ? 'You do not have any registered vehicles in your account yet. Try searching by VIN.'
                          : 'No vehicles match your current search query.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => setVehicleSelectionMode('vin')}
                        className="mt-3 px-3 py-1.5 bg-blue-50 text-blue-700 hover:bg-blue-100 rounded-lg text-xs font-semibold cursor-pointer"
                      >
                        Switch to VIN Lookup
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {filteredGarageVehicles.map((veh) => {
                        const isSelected = selectedVehicle?.id === veh.id;
                        return (
                          <div
                            key={veh.id}
                            onClick={() => setSelectedVehicle(veh)}
                            className={`p-4 rounded-2xl border transition-all cursor-pointer text-left flex flex-col justify-between ${isSelected
                                ? 'border-blue-600 ring-2 ring-blue-500/20 bg-blue-50/30'
                                : 'border-slate-200 hover:border-blue-300 bg-white hover:bg-slate-50/50'
                              }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <div>
                                <h4 className="text-sm font-black text-slate-900">
                                  {veh.make} {veh.model} {veh.year ? `(${veh.year})` : ''}
                                </h4>
                                <div className="flex items-center gap-2 mt-1">
                                  {veh.license_plate && (
                                    <span className="px-2 py-0.5 rounded bg-slate-100 font-mono text-[11px] font-bold text-slate-700 border border-slate-200">
                                      {veh.license_plate}
                                    </span>
                                  )}
                                  {veh.fuel_type && (
                                    <span className="text-[11px] font-medium text-slate-500 capitalize">
                                      {veh.fuel_type}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <div className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${isSelected
                                  ? 'bg-blue-600 border-blue-600 text-white'
                                  : 'border-slate-300 bg-white'
                                }`}>
                                {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </div>
                            </div>

                            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-mono">
                              <span className="truncate">VIN: {veh.vin}</span>
                              {veh.mileage && (
                                <span className="text-slate-500 font-sans font-medium">
                                  {Number(veh.mileage).toLocaleString()} km
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {vehicleSelectionMode === 'vin' && (
                <div className="space-y-4 max-w-xl">
                  <form onSubmit={handleFindVehicleByVin} className="space-y-3">
                    <label className="block text-xs font-bold text-slate-700">
                      Vehicle Identification Number (VIN)
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Key className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          placeholder="e.g. 1HGCR2F83HA123456"
                          value={vinInput}
                          onChange={(e) => setVinInput(e.target.value.toUpperCase())}
                          className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-medium text-slate-900 uppercase focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                          autoComplete="off"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={searchingVin}
                        className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      >
                        {searchingVin ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        <span>{searchingVin ? 'Searching...' : 'Find Vehicle'}</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">
                      Enter the exact 17-character VIN listed on your vehicle title or registration document.
                    </p>
                  </form>

                  {selectedVehicle && (
                    <div className="bg-blue-50/50 border border-blue-200 rounded-2xl p-4 mt-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
                            <Car className="w-5 h-5" />
                          </div>
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700">
                              Vehicle Found & Selected
                            </span>
                            <h4 className="text-sm font-black text-slate-900">
                              {selectedVehicle.make} {selectedVehicle.model} {selectedVehicle.year ? `(${selectedVehicle.year})` : ''}
                            </h4>
                            <p className="text-xs font-mono text-slate-500 mt-0.5">
                              VIN: {selectedVehicle.vin}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          {selectedVehicle.license_plate && (
                            <span className="px-2 py-0.5 rounded bg-white font-mono text-xs font-bold text-slate-800 border border-blue-200">
                              {selectedVehicle.license_plate}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <div className="text-xs text-slate-500">
                  {selectedVehicle ? (
                    <span className="text-emerald-700 font-semibold flex items-center gap-1">
                      <Check className="w-4 h-4" /> Selected: {selectedVehicle.make} {selectedVehicle.model}
                    </span>
                  ) : (
                    <span>Please select a vehicle to proceed</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={!selectedVehicle}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Continue to Recipient</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && selectedVehicle && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-200 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                    <Car className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="text-[10px] text-slate-400 uppercase font-bold tracking-wider">Vehicle Selected</span>
                    <p className="text-xs font-bold text-slate-900 leading-tight">
                      {selectedVehicle.make} {selectedVehicle.model} ({selectedVehicle.year}) • {selectedVehicle.license_plate || selectedVehicle.vin}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  Change
                </button>
              </div>

              <div>
                <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <UserCheck className="w-5 h-5 text-blue-600" />
                  Step 2: Identify & Verify New Owner
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter the new owner's AutoTrack @username or email address.
                </p>
              </div>

              <form onSubmit={handleFindRecipient} className="space-y-4 max-w-xl">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1.5">
                    New Owner's @Username or Email
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        placeholder="usename"
                        value={recipientQuery}
                        onChange={(e) => setRecipientQuery(e.target.value)}
                        className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                        autoComplete="off"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={searchingRecipient}
                      className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-xs font-bold rounded-xl transition-colors shrink-0 flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    >
                      {searchingRecipient ? (
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Search className="w-3.5 h-3.5" />
                      )}
                      <span>{searchingRecipient ? 'Verifying...' : 'Verify User'}</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1.5">
                    Tip: Ask the recipient for their unique AutoTrack username or registered email address.
                  </p>
                </div>
              </form>

              {recipientUser && (
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-2xl p-4 max-w-xl space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-black rounded-full flex items-center gap-1">
                      <ShieldCheck className="w-3 h-3" /> VERIFIED RECIPIENT
                    </span>
                    <button
                      type="button"
                      onClick={() => setRecipientUser(null)}
                      className="text-xs text-slate-400 hover:text-slate-600"
                    >
                      Clear
                    </button>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-xl bg-emerald-600 text-white flex items-center justify-center text-sm font-black shrink-0 shadow-2xs">
                      {recipientUser.first_name?.[0] || recipientUser.username?.[0]?.toUpperCase() || 'U'}
                    </div>
                    <div className="min-w-0">
                      <h4 className="text-sm font-black text-slate-900 leading-tight">
                        {getFullName(recipientUser)}
                      </h4>
                      <p className="text-xs text-slate-500 font-medium">
                        {recipientUser.username ? `@${recipientUser.username}` : recipientUser.email}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {recipientUser && (
                <div className="space-y-4 max-w-xl pt-2 border-t border-slate-100">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1.5">
                      Transfer Reason / Categorization
                    </label>
                    <select
                      value={transferReason}
                      onChange={(e) => setTransferReason(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    >
                      <option value="Private Sale">Private Sale</option>
                      <option value="Gift / Family Transfer">Gift / Family Transfer</option>
                      <option value="Company Vehicle Reassignment">Company Vehicle Reassignment</option>
                      <option value="Dealership Trade-in">Dealership Trade-in</option>
                      <option value="Other">Other (Specify below)</option>
                    </select>
                  </div>

                  {transferReason === 'Other' && (
                    <div>
                      <label className="block text-xs font-bold text-slate-700 mb-1">
                        Specific Transfer Reason
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. Legal settlement, auction sale..."
                        value={customReason}
                        onChange={(e) => setCustomReason(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Transfer Notes / Log Remarks (Optional)
                    </label>
                    <textarea
                      rows={2}
                      placeholder="Add any service warranty handover details or notes..."
                      value={transferNotes}
                      onChange={(e) => setTransferNotes(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-blue-600 focus:bg-white"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Back to Vehicle
                </button>

                <button
                  type="button"
                  onClick={() => setStep(3)}
                  disabled={!recipientUser}
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <span>Review Transfer</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

            </div>
          )}

          {step === 3 && selectedVehicle && recipientUser && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs space-y-6">
              <div>
                <h3 className="text-base font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-blue-600" />
                  Step 3: Review and Confirm Transfer
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Check all the details below before completing the transfer.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
                <div className="grid grid-cols-1 md:grid-cols-7 gap-4 items-center">
                  <div className="md:col-span-3 bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Current Registered Owner
                    </span>
                    <p className="text-sm font-black text-slate-900">
                      {getFullName(user) || user?.email || 'Current Owner'}
                    </p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">ID: {user?.id}</p>
                  </div>

                  <div className="md:col-span-1 flex flex-col items-center justify-center py-2">
                    <div className="w-10 h-10 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center shadow-2xs">
                      <ArrowRightLeft className="w-5 h-5" />
                    </div>
                    <span className="text-[10px] font-bold text-blue-800 bg-blue-50 px-2 py-0.5 rounded-full mt-1 border border-blue-200 text-center">
                      {transferReason}
                    </span>
                  </div>

                  <div className="md:col-span-3 bg-white p-4 rounded-xl border border-emerald-200 shadow-2xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600 block mb-1">
                      New Registered Owner
                    </span>
                    <p className="text-sm font-black text-slate-900">
                      {getFullName(recipientUser)}
                    </p>
                    <p className="text-xs text-slate-500">
                      {recipientUser.username ? `@${recipientUser.username}` : recipientUser.email}
                    </p>
                    <p className="text-[10px] text-slate-400 font-mono mt-1">ID: {recipientUser.id}</p>
                  </div>

                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
                <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Vehicle Specifications for Title Record
                </h4>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">Make & Model</span>
                    <span className="font-bold text-slate-800">{selectedVehicle.make} {selectedVehicle.model}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">Model Year</span>
                    <span className="font-bold text-slate-800">{selectedVehicle.year || 'N/A'}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">License Plate</span>
                    <span className="font-bold text-slate-800 font-mono">{selectedVehicle.license_plate || 'Unassigned'}</span>
                  </div>
                  <div className="bg-slate-50 p-2.5 rounded-lg">
                    <span className="text-[10px] text-slate-400 block">Current Mileage</span>
                    <span className="font-bold text-slate-800">{selectedVehicle.mileage ? `${Number(selectedVehicle.mileage).toLocaleString()} km` : 'N/A'}</span>
                  </div>
                </div>

                <div className="bg-slate-50 p-3 rounded-lg flex items-center justify-between text-xs font-mono">
                  <span className="text-slate-500">VIN: {selectedVehicle.vin}</span>
                  <button
                    type="button"
                    onClick={() => handleCopyVin(selectedVehicle.vin)}
                    className="flex items-center gap-1 text-[11px] text-blue-600 hover:text-blue-800 font-sans font-semibold cursor-pointer"
                  >
                    {copiedVin === selectedVehicle.vin ? (
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedVin === selectedVehicle.vin ? 'Copied' : 'Copy VIN'}</span>
                  </button>
                </div>
              </div>

              <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-4 text-xs space-y-3">
                <div className="flex items-start gap-2.5 text-amber-900">
                  <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-amber-950">Important Transfer Notice</p>
                    <p className="text-amber-800 text-[11px] mt-0.5 leading-relaxed">
                      Once this transfer is completed, this car and its full service history will be moved to <strong>{getFullName(recipientUser)}</strong>'s garage.
                    </p>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 pt-2 border-t border-amber-200/60 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreeTerms}
                    onChange={(e) => setAgreeTerms(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded text-blue-600 focus:ring-blue-500 border-amber-300"
                  />
                  <span className="text-[11px] font-semibold text-amber-950">
                    I confirm that I am authorized to transfer title to this vehicle and that the recipient information is accurate.
                  </span>
                </label>
              </div>

              <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  disabled={isSubmitting}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl transition-colors cursor-pointer"
                >
                  Back to Recipient
                </button>

                <button
                  type="button"
                  onClick={handleExecuteTransfer}
                  disabled={!agreeTerms || isSubmitting}
                  className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition-colors flex items-center gap-2 cursor-pointer shadow-xs"
                >
                  {isSubmitting ? (
                    <RefreshCw className="w-4 h-4 animate-spin" />
                  ) : (
                    <ShieldCheck className="w-4 h-4" />
                  )}
                  <span>{isSubmitting ? 'Transferring Ownership...' : 'Confirm & Execute Title Transfer'}</span>
                </button>
              </div>

            </div>
          )}

        </div>
      )}

    </div>
  );
}