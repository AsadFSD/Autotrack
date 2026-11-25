import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Phone, 
  Clock, 
  MapPin, 
  Wrench, 
  CheckCircle2, 
  AlertTriangle, 
  FileText,
  Radio,
  CreditCard,
  Check
} from 'lucide-react';
import { emergencyAPI } from '../emergencyAPI';
import { useAuth } from '../../../hooks/useAuth';
import PaymentReceiptModal from '../../../components/payment/PaymentReceiptModal';
import PaymentModal from '../../../components/payment/PaymentModal';
import { paymentsAPI } from '../../../services/paymentsAPI';

export default function LiveMechanicTracker({
  dispatchData,
  onRefresh,
  onCancelSuccess
}) {
  const { user } = useAuth();
  const [activeDispatch, setActiveDispatch] = useState(dispatchData);
  const [cancelling, setCancelling] = useState(false);
  const [showReceipt, setShowReceipt] = useState(false);
  const [callNotice, setCallNotice] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [trackerError, setTrackerError] = useState('');

  const [pendingBill, setPendingBill] = useState(null);
  const [showPayBillModal, setShowPayBillModal] = useState(false);
  const [showVisitingFeeModal, setShowVisitingFeeModal] = useState(false);
  const [visitingFeePaid, setVisitingFeePaid] = useState(false);

  useEffect(() => {
    setActiveDispatch(dispatchData);
    paymentsAPI.getPending().then(res => {
      const bills = res?.pending_bills || [];
      const match = bills.find(b => String(b.booking_id) === String(dispatchData?.id));
      if (match) {
        setPendingBill(match);
      } else if (bills.length > 0) {
        setPendingBill(bills[0]);
      }
    }).catch(() => {});
  }, [dispatchData]);

  const currentStep = activeDispatch?.status || activeDispatch?.dispatch_status || 'dispatched';
  const etaMinutes = activeDispatch?.estimated_eta_minutes != null 
    ? activeDispatch.estimated_eta_minutes 
    : (activeDispatch?.eta_minutes != null ? activeDispatch.eta_minutes : 12);

  const STEPS = [
    { key: 'requested', label: 'Received', desc: 'Locating nearby mobile mechanic unit' },
    { key: 'dispatched', label: 'Mechanic Assigned', desc: 'Mechanic unit assigned & geared up' },
    { key: 'en_route', label: 'On The Way', desc: 'Mobile repair van in transit to your GPS location' },
    { key: 'arrived', label: 'Arrived On Site', desc: 'Technician reached and initiated diagnostics' },
    { key: 'in_progress', label: 'Repair In Progress', desc: 'Roadside rescue operations underway' },
    { key: 'completed', label: 'Rescue Complete', desc: 'Vehicle tested & safe to drive' }
  ];

  const getStepIndex = (status) => {
    const idx = STEPS.findIndex(s => s.key === status);
    return idx >= 0 ? idx : 1;
  };

  const currentIndex = getStepIndex(currentStep);

  const handleCancel = async () => {
    if (!activeDispatch?.id || cancelling) return;
    setCancelling(true);
    setTrackerError('');
    try {
      await emergencyAPI.cancel(activeDispatch.id, 'User requested cancellation');
      setConfirmCancelOpen(false);
      if (onCancelSuccess) onCancelSuccess();
      if (onRefresh) onRefresh();
    } catch (err) {
      const msg = err.response?.data?.error || err.response?.data?.message || 'Failed to cancel dispatch';
      setTrackerError(msg);
    } finally {
      setCancelling(false);
    }
  };

  const handleCall = () => {
    setCallNotice(true);
    setTimeout(() => setCallNotice(false), 5000);
  };

  const rawLat = Number(activeDispatch?.customer_lat);
  const rawLng = Number(activeDispatch?.customer_lng);
  const customerLat = Number.isFinite(rawLat) ? rawLat : 33.6844;
  const customerLng = Number.isFinite(rawLng) ? rawLng : 73.0479;

  const distanceNum = Number(activeDispatch?.distance_km);
  const ratingNum = Number(activeDispatch?.mechanic_rating);

  return (
    <div className="space-y-5">
      
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 font-semibold text-slate-500">
          <Link to="/dashboard" className="text-blue-600 hover:text-blue-800 transition-colors font-medium flex items-center gap-1 hover:underline">
            Dashboard
          </Link>
          <span className="text-slate-300">/</span>
          <span className="text-slate-900 font-bold">Emergency Live Dispatch</span>
          {activeDispatch?.service_center_name && (
            <>
              <span className="text-slate-300">/</span>
              <span className="text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md font-bold text-[11px] truncate max-w-[200px] sm:max-w-none">
                {activeDispatch.service_center_name}
              </span>
            </>
          )}
        </div>
        <div className="flex items-center gap-2 text-[11px] font-bold">
          <Link
            to="/dashboard"
            className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-200 rounded-xl shadow-2xs transition-colors flex items-center gap-1"
          >
            ← Back to Dashboard
          </Link>
        </div>
      </div>

      <div className="bg-gradient-to-r from-rose-600 via-rose-700 to-amber-600 rounded-2xl p-5 text-white shadow-lg relative overflow-hidden">
        <div className="absolute right-0 top-0 translate-x-4 -translate-y-4 opacity-10 pointer-events-none">
          <Wrench className="w-48 h-48" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="flex h-3 w-3 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-white"></span>
              </span>
              <span className="text-[11px] font-extrabold uppercase tracking-wider bg-black/20 px-2 py-0.5 rounded-md backdrop-blur-xs">
                Live Roadside Telemetry
              </span>
              <span className="text-xs font-mono font-bold bg-white/20 px-2 py-0.5 rounded-md">
                {activeDispatch?.emergency_code || 'SOS-ACTIVE'}
              </span>
            </div>

            <h2 className="text-xl font-extrabold tracking-tight">
              {currentStep === 'completed' 
                ? 'Rescue Complete & Verified' 
                : currentStep === 'arrived' 
                ? 'Mechanic Has Arrived at Your Breakdown Spot' 
                : currentStep === 'in_progress'
                ? 'Roadside Repair in Progress'
                : 'Mobile Mechanic Van is On The Way'}
            </h2>

            <p className="text-xs text-rose-100 max-w-xl">
              {activeDispatch?.emergency_title || 'Emergency Roadside Assistance'} • {activeDispatch?.service_center_name || 'Emergency Response Unit'}
            </p>
          </div>

          {currentStep !== 'completed' && (
            <div className="bg-white/10 backdrop-blur-md border border-white/20 rounded-xl p-3.5 text-center min-w-[130px] shrink-0">
              <span className="text-[10px] uppercase font-bold text-rose-100 block tracking-wider">Estimated Arrival</span>
              <div className="text-2xl font-black tracking-tight mt-0.5">
                {etaMinutes > 0 ? `${etaMinutes} MINS` : 'ARRIVED'}
              </div>
              <span className="text-[10px] text-rose-200 block">
                {Number.isFinite(distanceNum) ? `${distanceNum.toFixed(1)} km away` : 'Fast Dispatch'}
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        <div className="lg:col-span-2 space-y-6">
          
          <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center border border-rose-100">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {currentStep === 'requested'
                      ? 'SOS Transmitted — Awaiting Workshop Confirmation'
                      : currentStep === 'dispatched'
                      ? 'Rapid Emergency Unit Assigned'
                      : currentStep === 'en_route'
                      ? 'Technician En Route to Vehicle'
                      : currentStep === 'arrived'
                      ? 'Technician Arrived at Breakdown Spot'
                      : currentStep === 'in_progress'
                      ? 'Active Roadside Diagnosis & Repair'
                      : 'Emergency Roadside Rescue Completed'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Live coordination link with {activeDispatch?.service_center_name || 'Assigned Workshop'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                  Live Dispatch Link
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                <span className="font-bold text-slate-700">Rescue Lifecycle Progress</span>
                <span className="font-semibold text-rose-600">Step {currentIndex + 1} of 6: {STEPS[currentIndex]?.label}</span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                {STEPS.map((stepItem, idx) => {
                  const isDone = idx <= currentIndex;
                  const isCurrent = idx === currentIndex;

                  return (
                    <div 
                      key={stepItem.key} 
                      className={`p-3 rounded-xl border text-center transition-all ${
                        isCurrent
                          ? 'bg-rose-50 border-rose-400 text-rose-900 shadow-xs'
                          : isDone
                          ? 'bg-slate-50 border-slate-200 text-slate-800'
                          : 'bg-white border-slate-100 text-slate-400'
                      }`}
                    >
                      <div className="flex items-center justify-center mb-1.5">
                        {isDone ? (
                          <CheckCircle2 className={`w-4 h-4 ${isCurrent ? 'text-rose-600' : 'text-emerald-600'}`} />
                        ) : (
                          <div className="w-3.5 h-3.5 rounded-full border border-slate-300" />
                        )}
                      </div>
                      <span className="text-xs font-bold block leading-tight truncate">{stepItem.label}</span>
                      <span className="text-[10px] text-slate-400 hidden sm:block mt-1 leading-snug truncate">
                        {stepItem.desc}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-slate-700">
                <MapPin className="w-4 h-4 text-rose-600 shrink-0" />
                <span>
                  <strong className="text-slate-900 font-semibold">Incident Coordinates:</strong> {customerLat.toFixed(4)}°N, {customerLng.toFixed(4)}°E
                </span>
              </div>
              <div className="flex items-center gap-2 text-slate-500">
                <Clock className="w-4 h-4 text-blue-600 shrink-0" />
                <span>ETA: <strong className="text-slate-900">{etaMinutes > 0 ? `${etaMinutes} mins` : 'On scene'}</strong> ({Number.isFinite(distanceNum) ? `${distanceNum.toFixed(1)} km` : 'Near'})</span>
              </div>
            </div>

          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Breakdown Details & Location
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <span className="text-slate-500 font-medium block">Breakdown Address / Landmark:</span>
                <span className="font-bold text-slate-900 block">{activeDispatch?.customer_address || 'Main Expressway, Sector H-8 / Blue Area'}</span>
                <span className="text-[11px] text-slate-500 block">{activeDispatch?.notes || 'Vehicle stalled, assistance required'}</span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-100 space-y-1">
                <span className="text-slate-500 font-medium block">Vehicle Model & Plate:</span>
                <span className="font-bold text-slate-900 block">
                  {activeDispatch?.vehicle_make ? `${activeDispatch.vehicle_make} ${activeDispatch.vehicle_model || ''} (${activeDispatch.vehicle_year || ''})` : 'Vehicle Not Specified'}
                </span>
                <span className="text-xs font-mono text-blue-600 font-bold block">
                  {activeDispatch?.vehicle_registration || activeDispatch?.vin || 'N/A'}
                </span>
              </div>
            </div>
          </div>

        </div>

        <div className="space-y-6">
          
          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Assigned Unit & Dispatcher
              </span>
              <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-md">
                Verified Unit
              </span>
            </div>

            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500 text-slate-950 font-black text-xl flex items-center justify-center shadow-xs shrink-0">
                <Wrench className="w-6 h-6 text-slate-950" />
              </div>
              <div className="min-w-0 flex-1">
                <h4 className="text-sm font-extrabold text-slate-900 truncate">
                  {activeDispatch?.service_center_name ? `${activeDispatch.service_center_name} Emergency Unit` : 'Emergency Response Unit'}
                </h4>
                <p className="text-[11px] text-slate-500 truncate font-semibold">
                  {activeDispatch?.vehicle_number || 'Rapid Emergency Van'}
                </p>
                <div className="flex items-center gap-1 mt-0.5 text-[11px] font-bold text-amber-600">
                  <span>★ {Number.isFinite(ratingNum) ? ratingNum.toFixed(1) : '4.9'}</span>
                  <span className="text-slate-400 font-normal">({activeDispatch?.service_center_name || 'Verified Workshop'})</span>
                </div>
              </div>
            </div>

            <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-xl space-y-0.5">
              <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Dispatched Vehicle</span>
              <span className="text-xs font-bold text-slate-800 block">
                {activeDispatch?.vehicle_number || 'Rapid Emergency Van'}
              </span>
            </div>

            <div className="pt-1">
              <a
                href={`tel:${activeDispatch?.mechanic_phone || activeDispatch?.service_center_phone || '+92614589008'}`}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer no-underline"
              >
                <Phone className="w-4 h-4" />
                <span>Call Unit ({activeDispatch?.mechanic_phone || activeDispatch?.service_center_phone || '+92-61-4589008'})</span>
              </a>

              {callNotice && (
                <div className="mt-2 p-2.5 bg-emerald-50 border border-emerald-200 rounded-xl text-center text-xs text-emerald-800 font-semibold">
                  Connecting telephone call to {activeDispatch?.mechanic_name || 'dispatcher'}...
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 text-xs space-y-1">
              <span className="text-slate-400 font-medium block text-[10px] uppercase tracking-wider">Dispatched Workshop</span>
              <div className="font-bold text-slate-900">
                {activeDispatch?.service_center_name || 'Authorized Service Network'}
              </div>
              <div className="text-slate-500 text-[11px]">
                {activeDispatch?.service_center_address || 'Authorized Service Network'}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Payment & Billing
              </span>
              <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                Paid in Full
              </span>
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Base Rescue Fee:</span>
                <span className="font-semibold text-slate-800">PKR {Number(activeDispatch?.base_fee || 700).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Emergency Surcharge:</span>
                <span className="font-semibold text-rose-600">+PKR {Number(activeDispatch?.emergency_surcharge || 350).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Distance Logistics Fee:</span>
                <span className="font-semibold text-slate-800">+PKR {Number(activeDispatch?.distance_charge || 200).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Platform Tech Fee:</span>
                <span className="font-semibold text-slate-700">+PKR {Number(activeDispatch?.platform_fee || 50).toLocaleString()}</span>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-slate-100 text-sm font-extrabold text-slate-900">
                <span>Total Paid</span>
                <span className="text-blue-600">
                  PKR {Number(activeDispatch?.total_amount || 1300).toLocaleString()}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowReceipt(true)}
              className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>View Official Tax Receipt</span>
            </button>
          </div>

          {currentIndex >= 3 && !visitingFeePaid && (
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 shadow-2xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-amber-900 flex items-center gap-1.5">
                  <Wrench className="w-3.5 h-3.5 text-amber-600" />
                  <span>Visiting Inspection Charge</span>
                </span>
                <span className="text-[10px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
                  PKR 100 Flat
                </span>
              </div>
              <p className="text-[11px] text-amber-800 leading-snug">
                Did the mechanic check your car without performing repairs? You can select to pay only the flat PKR 100 visiting service charge.
              </p>
              <button
                type="button"
                onClick={() => setShowVisitingFeeModal(true)}
                className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Pay Visiting Charge Only (PKR 100)</span>
              </button>
            </div>
          )}

          {visitingFeePaid && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 font-bold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Visiting Service Charge Paid (PKR 100)</span>
            </div>
          )}

          {pendingBill && (
            <div className="bg-emerald-50 border-2 border-emerald-300 rounded-2xl p-4 shadow-2xs space-y-2.5 animate-fadeIn">
              <div className="flex items-center justify-between">
                <span className="text-xs font-extrabold text-emerald-950 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-emerald-600" />
                  <span>Repair Service Bill Ready</span>
                </span>
                <span className="text-[10px] font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full">
                  PKR {Number(pendingBill.amount).toLocaleString()}
                </span>
              </div>
              <p className="text-[11px] text-emerald-800 leading-snug">
                The mechanic has fixed your vehicle and issued an official service bill ({pendingBill.metadata?.service_title || 'Roadside Mechanical Repair'}).
              </p>
              <button
                type="button"
                onClick={() => setShowPayBillModal(true)}
                className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pay Repair Bill (PKR {Number(pendingBill.amount).toLocaleString()})</span>
              </button>
            </div>
          )}

          {trackerError && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 font-semibold">
              {trackerError}
            </div>
          )}

          {currentStep !== 'completed' && currentStep !== 'in_progress' && (
            <button
              type="button"
              onClick={() => setConfirmCancelOpen(true)}
              disabled={cancelling}
              className="w-full py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors cursor-pointer"
            >
              {cancelling ? 'Cancelling Dispatch...' : 'Cancel Emergency Rescue Request'}
            </button>
          )}

        </div>

      </div>

      {confirmCancelOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl border border-slate-200">
            <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="text-center space-y-1">
              <h3 className="text-base font-bold text-slate-900">Cancel Roadside Rescue?</h3>
              <p className="text-xs text-slate-500">
                Are you sure you want to recall the dispatched mobile mechanic unit?
              </p>
            </div>
            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(false)}
                className="flex-1 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors"
              >
                No, Keep Active
              </button>
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="flex-1 py-2 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-colors"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel SOS'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showReceipt && (
        <PaymentReceiptModal
          payment={{
            transaction_id: activeDispatch?.payment_txn_id || activeDispatch?.payment_id || '92b86b1c-6212-4e7c-9051-f33ef8df50dd',
            amount: Number(activeDispatch?.total_fee || activeDispatch?.total_amount || 1423),
            base_fee: Number(activeDispatch?.base_fee || 700),
            distance_charge: Number(activeDispatch?.distance_charge || 273),
            emergency_surcharge: Number(activeDispatch?.emergency_surcharge || 350),
            platform_fee: Number(activeDispatch?.platform_fee || 100),
            payment_method: activeDispatch?.payment_method || 'jazzcash',
            payer_name: user?.first_name ? `${user.first_name} ${user.last_name || ''}`.trim() : (activeDispatch?.customer_name || 'Authorized Vehicle Owner'),
            payer_account: user?.phone || activeDispatch?.customer_phone || '0300 1234567',
            service_center_name: activeDispatch?.service_center_name || 'AutoTrack Central Dispatch',
            service_center_address: activeDispatch?.service_center_address || 'Authorized Partner Workshop',
            paid_at: activeDispatch?.created_at
          }}
          onClose={() => setShowReceipt(false)}
        />
      )}

      {showVisitingFeeModal && (
        <PaymentModal
          isOpen={showVisitingFeeModal}
          onClose={() => setShowVisitingFeeModal(false)}
          onPaymentSuccess={() => {
            setShowVisitingFeeModal(false);
            setVisitingFeePaid(true);
            if (onRefresh) onRefresh();
          }}
          quote={{
            base_fee: 0,
            emergency_surcharge: 0,
            distance_charge: 100,
            platform_fee: 0,
            total: 100,
            service_title: 'Mechanic Visiting & Diagnostic Inspection Charge'
          }}
          initialMethod="jazzcash"
          bookingId={activeDispatch?.id}
          bookingType="emergency_dispatch"
        />
      )}

      {showPayBillModal && pendingBill && (
        <PaymentModal
          isOpen={showPayBillModal}
          onClose={() => setShowPayBillModal(false)}
          onPaymentSuccess={() => {
            setShowPayBillModal(false);
            setPendingBill(null);
            if (onRefresh) onRefresh();
          }}
          quote={{
            base_fee: Number(pendingBill.metadata?.labor_fee || pendingBill.base_fee || 0),
            emergency_surcharge: Number(pendingBill.metadata?.parts_fee || pendingBill.emergency_surcharge || 0),
            distance_charge: 0,
            platform_fee: Number(pendingBill.platform_fee || 50),
            total: Number(pendingBill.amount || 0),
            service_title: pendingBill.metadata?.service_title || pendingBill.service_title || 'Roadside Mechanical Repair Invoice'
          }}
          initialMethod="jazzcash"
          bookingId={pendingBill.booking_id || pendingBill.id}
          bookingType="service_receipt"
        />
      )}

    </div>
  );
}
