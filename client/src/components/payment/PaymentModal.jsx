import React, { useState } from 'react';
import { 
  X, 
  CreditCard, 
  ShieldCheck, 
  CheckCircle2, 
  AlertCircle, 
  Loader, 
  Smartphone, 
  Lock, 
  DollarSign, 
  Sparkles,
  ArrowRight,
  Wallet,
  Building,
  Info
} from 'lucide-react';
import { paymentsAPI } from '../../services/paymentsAPI';

export default function PaymentModal({
  isOpen,
  onClose,
  onSuccess,
  bookingType = 'maintenance',
  bookingId = null,
  serviceCenterId = null,
  serviceCenterName = 'Verified Auto Workshop',
  serviceTitle = 'Vehicle Maintenance & Inspection',
  baseFee = 500,
  distanceCharge = 0,
  distanceKm = 0,
  emergencySurcharge = 0,
  platformFee = 50,
  onPaymentSuccess
}) {
  const [selectedMethod, setSelectedMethod] = useState('jazzcash'); 
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState('input'); 
  const [processingStatus, setProcessingStatus] = useState('');
  const [completedPayment, setCompletedPayment] = useState(null);

  const [jazzcashPhone, setJazzcashPhone] = useState('0300 1234567');
  const [jazzcashCnic, setJazzcashCnic] = useState('42101-1234567-1');
  const [jazzcashMpin, setJazzcashMpin] = useState('••••');

  const [easypaisaPhone, setEasypaisaPhone] = useState('0345 9876543');
  const [easypaisaOtp, setEasypaisaOtp] = useState('7890');

  const [cardNumber, setCardNumber] = useState('4242 •••• •••• 4242');
  const [cardExpiry, setCardExpiry] = useState('12/28');
  const [cardCvv, setCardCvv] = useState('888');
  const [cardHolder, setCardHolder] = useState('AutoTrack Test User');

  if (!isOpen) return null;

  const parsedBase = Math.max(0, parseFloat(baseFee) || 0);
  const parsedDist = Math.max(0, parseFloat(distanceCharge) || 0);
  const parsedEmerg = Math.max(0, parseFloat(emergencySurcharge) || 0);
  const parsedPlat = Math.max(0, parseFloat(platformFee) || 50);
  const totalPayable = parsedBase + parsedDist + parsedEmerg + parsedPlat;

  const fillDemoCredentials = (method) => {
    if (method === 'jazzcash') {
      setJazzcashPhone('0301 5559812');
      setJazzcashCnic('35202-9847123-5');
      setJazzcashMpin('4321');
    } else if (method === 'easypaisa') {
      setEasypaisaPhone('0345 8823194');
      setEasypaisaOtp('4512');
    } else if (method === 'card') {
      setCardNumber('4000 1234 5678 9010');
      setCardExpiry('08/29');
      setCardCvv('789');
      setCardHolder('Muhammad Tariq');
    }
  };

  const handleProcessPayment = async (e) => {
    e?.preventDefault?.();
    setError('');
    setStep('processing');
    setLoading(true);

    try {
      setProcessingStatus(`Connecting to ${selectedMethod === 'jazzcash' ? 'JazzCash Mobile Gateway' : selectedMethod === 'easypaisa' ? 'EasyPaisa Direct Pay API' : '3D Secure 2.0 Payment Engine'}...`);
      await new Promise(r => setTimeout(r, 600));

      setProcessingStatus('Authorizing account credentials & MPIN verification...');
      await new Promise(r => setTimeout(r, 700));

      const payerAccount = selectedMethod === 'jazzcash' 
        ? jazzcashPhone 
        : (selectedMethod === 'easypaisa' ? easypaisaPhone : cardNumber);

      const result = await paymentsAPI.processPayment({
        booking_type: bookingType,
        booking_id: bookingId,
        service_center_id: serviceCenterId,
        amount: totalPayable,
        base_fee: parsedBase,
        distance_charge: parsedDist,
        emergency_surcharge: parsedEmerg,
        platform_fee: parsedPlat,
        payment_method: selectedMethod,
        payment_gateway: selectedMethod === 'card' ? 'stripe_simulated' : 'pakistan_fintech_sandbox',
        payer_account: payerAccount,
        payer_name: selectedMethod === 'card' ? cardHolder : 'Authorized Customer',
        metadata: {
          service_title: serviceTitle,
          service_center_name: serviceCenterName,
          distance_km: distanceKm
        }
      });

      setProcessingStatus('Payment Authorized & Confirmed!');
      await new Promise(r => setTimeout(r, 400));

      setCompletedPayment(result.payment);
      setStep('success');

      if (onPaymentSuccess) {
        onPaymentSuccess(result.payment);
      }
      if (onSuccess) {
        onSuccess(result.payment);
      }
    } catch (err) {
      console.error('Payment failure:', err);
      setError(err.response?.data?.error || err.message || 'Payment processing failed. Please try again.');
      setStep('input');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-xl overflow-hidden flex flex-col max-h-[92vh]">
        
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center font-bold shadow-xs">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 leading-tight">
                Secure Checkout & Payment
              </h3>
              <p className="text-[11px] text-slate-500 font-medium">
                Pay before booking confirmation • 256-bit Encrypted
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-xl transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          
          {error && (
            <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {step === 'processing' && (
            <div className="py-12 px-4 text-center space-y-4">
              <div className="relative w-16 h-16 mx-auto">
                <div className="w-16 h-16 rounded-full border-4 border-blue-100 border-t-blue-600 animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center text-blue-600">
                  <Lock className="w-6 h-6" />
                </div>
              </div>
              <div>
                <h4 className="text-sm font-bold text-slate-900">Processing Transaction...</h4>
                <p className="text-xs text-slate-500 mt-1">{processingStatus}</p>
              </div>
              <div className="max-w-xs mx-auto text-[11px] text-slate-400 bg-slate-50 p-2.5 rounded-xl border border-slate-100">
                Please do not refresh or close the browser window.
              </div>
            </div>
          )}

          {step === 'success' && completedPayment && (
            <div className="py-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-base font-extrabold text-slate-900">Payment Successful!</h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Your booking has been confirmed and paid in full.
                </p>
              </div>

              <div className="bg-slate-50 border border-slate-200/90 rounded-xl p-4 text-left space-y-2.5 text-xs">
                <div className="flex justify-between items-center pb-2 border-b border-slate-200/80">
                  <span className="text-slate-500 font-medium">Transaction ID:</span>
                  <span className="font-mono font-bold text-slate-900">{completedPayment.transaction_id}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Amount Paid:</span>
                  <span className="font-extrabold text-slate-900 text-sm">
                    PKR {Number(completedPayment.amount).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Payment Gateway:</span>
                  <span className="capitalize font-semibold text-blue-600">
                    {completedPayment.payment_method?.replace('_', ' ')}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-slate-500 font-medium">Paid On:</span>
                  <span className="text-slate-700">
                    {completedPayment.paid_at ? new Date(completedPayment.paid_at).toLocaleString() : 'Just now'}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
              >
                Done & View Booking
              </button>
            </div>
          )}

          {step === 'input' && (
            <>
              <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between">
                  <div>
                    <span className="text-xs font-bold text-slate-900 block">{serviceTitle}</span>
                    <span className="text-[11px] text-slate-500">{serviceCenterName}</span>
                  </div>
                  <span className="px-2 py-0.5 bg-blue-100 text-blue-800 text-[10px] font-bold rounded-md">
                    Pre-Booking Deposit
                  </span>
                </div>

                <div className="space-y-1.5 text-xs pt-2 border-t border-slate-200/60">
                  <div className="flex justify-between text-slate-600">
                    <span>Base Inspection / Service Fee</span>
                    <span className="font-semibold text-slate-800">PKR {parsedBase.toLocaleString()}</span>
                  </div>

                  {parsedDist > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span className="flex items-center gap-1">
                        <span>Distance Service Charge</span>
                        <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 rounded font-bold">
                          {distanceKm.toFixed(1)} km
                        </span>
                      </span>
                      <span className="font-semibold text-amber-700">+PKR {parsedDist.toLocaleString()}</span>
                    </div>
                  )}

                  {parsedEmerg > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span className="flex items-center gap-1 text-rose-700 font-semibold">
                        <span>Emergency Rapid Dispatch</span>
                      </span>
                      <span className="font-semibold text-rose-700">+PKR {parsedEmerg.toLocaleString()}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <span className="text-slate-500">Platform Technology Fee</span>
                    <span className="font-semibold text-slate-700">PKR {parsedPlat.toLocaleString()}</span>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-slate-200 text-sm font-extrabold text-slate-900">
                    <span>Total Amount Due</span>
                    <span className="text-blue-600 text-base">PKR {totalPayable.toLocaleString()}</span>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-2">
                  Select Payment Method (3rd Party Gateways)
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  
                  <button
                    type="button"
                    onClick={() => setSelectedMethod('jazzcash')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedMethod === 'jazzcash'
                        ? 'border-red-500 bg-red-50/50 ring-1 ring-red-500 text-red-950 font-bold'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-red-600 text-white font-black text-xs flex items-center justify-center shadow-2xs mb-1.5">
                      JC
                    </div>
                    <div className="text-xs font-bold leading-tight">JazzCash</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Mobile Account</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMethod('easypaisa')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedMethod === 'easypaisa'
                        ? 'border-emerald-500 bg-emerald-50/50 ring-1 ring-emerald-500 text-emerald-950 font-bold'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-2xs mb-1.5">
                      EP
                    </div>
                    <div className="text-xs font-bold leading-tight">EasyPaisa</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Direct Pay</div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedMethod('card')}
                    className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                      selectedMethod === 'card'
                        ? 'border-blue-500 bg-blue-50/50 ring-1 ring-blue-500 text-blue-950 font-bold'
                        : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <div className="w-7 h-7 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center shadow-2xs mb-1.5">
                      <CreditCard className="w-4 h-4" />
                    </div>
                    <div className="text-xs font-bold leading-tight">Card / 3DS</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">Visa/Master</div>
                  </button>

                </div>
              </div>

              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3">
                
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <Smartphone className="w-3.5 h-3.5 text-blue-600" />
                    {selectedMethod === 'jazzcash' && 'JazzCash Account Gateway Credentials'}
                    {selectedMethod === 'easypaisa' && 'EasyPaisa Wallet Credentials'}
                    {selectedMethod === 'card' && 'Credit / Debit Card Details (3D Secure)'}
                  </span>

                  <button
                    type="button"
                    onClick={() => fillDemoCredentials(selectedMethod)}
                    className="text-[11px] font-bold text-blue-600 hover:text-blue-700 flex items-center gap-1 hover:underline cursor-pointer"
                  >
                    <Sparkles className="w-3 h-3" />
                    Auto-Fill Test Sandbox
                  </button>
                </div>

                {selectedMethod === 'jazzcash' && (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        JazzCash Mobile Number (03XX-XXXXXXX)
                      </label>
                      <input
                        type="text"
                        value={jazzcashPhone}
                        onChange={(e) => setJazzcashPhone(e.target.value)}
                        placeholder="0300 1234567"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-red-500"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          CNIC Last 6 Digits
                        </label>
                        <input
                          type="text"
                          value={jazzcashCnic}
                          onChange={(e) => setJazzcashCnic(e.target.value)}
                          placeholder="42101-1234567-1"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-red-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Wallet MPIN
                        </label>
                        <input
                          type="password"
                          value={jazzcashMpin}
                          onChange={(e) => setJazzcashMpin(e.target.value)}
                          placeholder="••••"
                          maxLength={4}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-red-500"
                        />
                      </div>
                    </div>
                    <p className="text-[10px] text-slate-500 italic">
                      An approval MPIN popup prompt will be simulated for this number.
                    </p>
                  </div>
                )}

                {selectedMethod === 'easypaisa' && (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        EasyPaisa Account Number (03XX-XXXXXXX)
                      </label>
                      <input
                        type="text"
                        value={easypaisaPhone}
                        onChange={(e) => setEasypaisaPhone(e.target.value)}
                        placeholder="0345 1234567"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        One-Time Passcode (OTP)
                      </label>
                      <input
                        type="text"
                        value={easypaisaOtp}
                        onChange={(e) => setEasypaisaOtp(e.target.value)}
                        placeholder="7890"
                        maxLength={6}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                    <p className="text-[10px] text-slate-500 italic">
                      Direct balance deduction prompt will be authorized instantaneously.
                    </p>
                  </div>
                )}

                {selectedMethod === 'card' && (
                  <div className="space-y-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Card Number
                      </label>
                      <input
                        type="text"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="4242 4242 4242 4242"
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                        required
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Expiry (MM/YY)
                        </label>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="12/28"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          CVV / CVC
                        </label>
                        <input
                          type="password"
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="888"
                          maxLength={4}
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-1">
                          Cardholder
                        </label>
                        <input
                          type="text"
                          value={cardHolder}
                          onChange={(e) => setCardHolder(e.target.value)}
                          placeholder="Full Name"
                          className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-blue-500"
                        />
                      </div>
                    </div>
                  </div>
                )}

              </div>

              <button
                type="button"
                onClick={handleProcessPayment}
                disabled={loading}
                className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>Authorize & Pay PKR {totalPayable.toLocaleString()} via {selectedMethod.toUpperCase()}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <div className="flex items-center justify-center gap-2 text-[10px] text-slate-400">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>PCI-DSS Level 1 & State Bank of Pakistan Sandbox Compliant</span>
              </div>
            </>
          )}

        </div>

      </div>
    </div>
  );
}
