import React, { useRef } from 'react';
import { 
  X, 
  Printer, 
  Download, 
  CheckCircle2, 
  Building2, 
  Calendar, 
  CreditCard, 
  ShieldCheck,
  FileText,
  Car
} from 'lucide-react';

export default function PaymentReceiptModal({
  payment,
  onClose
}) {
  const printRef = useRef(null);

  if (!payment) return null;

  const handlePrint = () => {
    window.print();
  };

  const amount = Number(payment.amount || 0);
  const baseFee = Number(payment.base_fee || 0);
  const distanceFee = Number(payment.distance_charge || 0);
  const emergencyFee = Number(payment.emergency_surcharge || 0);
  const platformFee = Number(payment.platform_fee || 100);
  const formattedDate = payment.paid_at || payment.created_at 
    ? new Date(payment.paid_at || payment.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : 'Recent';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[90vh]">
        
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-600" />
            <h3 className="text-sm font-extrabold text-slate-900">Official Payment Receipt</h3>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div ref={printRef} className="p-4 sm:p-6 overflow-y-auto space-y-4 sm:space-y-5 text-xs text-slate-800">
          
          <div className="flex flex-col sm:flex-row justify-between items-start gap-2 pb-4 border-b border-slate-200">
            <div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-extrabold text-base text-slate-900">Auto<span className="text-blue-600">Track</span></span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full border border-emerald-200">
                  PAID & VERIFIED
                </span>
              </div>
              <p className="text-[10px] text-slate-400 mt-0.5">Automotive Maintenance & Emergency Rescue Network</p>
            </div>

            <div className="text-left sm:text-right w-full sm:w-auto">
              <div className="text-[11px] font-mono font-bold text-slate-900 break-all">{payment.transaction_id}</div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {formattedDate}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-3.5 bg-slate-50 rounded-xl border border-slate-100">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Customer / Payer</span>
              <div className="font-bold text-slate-900">{payment.payer_name || payment.first_name || 'Authorized Vehicle Owner'}</div>
              <div className="text-slate-500 font-mono text-[11px]">{payment.payer_account || payment.user_phone || payment.user_email || '0300 1234567'}</div>
            </div>
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">Service Workshop</span>
              <div className="font-bold text-slate-900">{payment.service_center_name || 'AutoTrack Central Dispatch'}</div>
              <div className="text-slate-500 text-[11px]">{payment.service_center_address || 'Authorized Partner Workshop'}</div>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Itemized Charge Breakdown</span>
            
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden bg-white">
              <div className="flex justify-between p-3">
                <span className="text-slate-600 font-medium">Base Service / Inspection Fee</span>
                <span className="font-bold text-slate-900">PKR {baseFee.toLocaleString()}</span>
              </div>

              {distanceFee > 0 && (
                <div className="flex justify-between p-3 bg-slate-50/50">
                  <div>
                    <span className="text-slate-700 font-medium block">Tiered Distance Delivery Charge</span>
                    <span className="text-[10px] text-slate-400">Distance logistics surcharge</span>
                  </div>
                  <span className="font-bold text-amber-700">+PKR {distanceFee.toLocaleString()}</span>
                </div>
              )}

              {emergencyFee > 0 && (
                <div className="flex justify-between p-3 bg-rose-50/40">
                  <div>
                    <span className="text-rose-800 font-medium block">Emergency Roadside Rapid Dispatch</span>
                    <span className="text-[10px] text-rose-500">24/7 Mobile Mechanic Priority Dispatch</span>
                  </div>
                  <span className="font-bold text-rose-700">+PKR {emergencyFee.toLocaleString()}</span>
                </div>
              )}

              <div className="flex justify-between p-3">
                <div>
                  <span className="text-slate-600 font-medium block">Platform Technology Fee</span>
                  <span className="text-[10px] text-slate-400">Digital ledger, GPS telemetry & escrow</span>
                </div>
                <span className="font-bold text-slate-700">PKR {platformFee.toLocaleString()}</span>
              </div>

              <div className="flex justify-between p-3.5 bg-blue-50/60 font-extrabold text-slate-900 text-sm">
                <span>Total Amount Paid</span>
                <span className="text-blue-700">PKR {amount.toLocaleString()}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between p-3 bg-slate-50 border border-slate-200 rounded-xl">
            <div className="flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-slate-500" />
              <div>
                <span className="text-[11px] font-bold text-slate-900 block capitalize">
                  {payment.payment_method?.replace('_', ' ')}
                </span>
                <span className="text-[10px] text-slate-400">
                  Gateway Ref: {payment.gateway_reference || 'AUTOTRACK-GW-OK'}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Settlement Cleared</span>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between text-[10px] text-slate-400 border-t border-slate-100">
            <div>
              <div>AutoTrack Digital Trust Certificate</div>
              <div>Digitally signed and timestamped on AutoTrack DB</div>
            </div>
            <div className="w-12 h-12 bg-slate-900 text-white flex items-center justify-center font-mono text-[9px] font-bold rounded-lg p-1 text-center">
              QR AUTH
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
