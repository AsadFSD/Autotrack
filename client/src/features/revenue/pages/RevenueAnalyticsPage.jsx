import React, { useState, useEffect } from 'react';
import { 
  TrendingUp, 
  DollarSign, 
  Percent, 
  Building2, 
  ShieldCheck, 
  Calculator,
  RefreshCw,
  CheckCircle2,
  Layers,
  Search,
  Filter,
  FileText,
  Loader,
  CreditCard,
  Wrench,
  ArrowRight,
  Clock,
  Sparkles
} from 'lucide-react';
import { useAuth } from '../../../hooks/useAuth';
import { paymentsAPI } from '../../../services/paymentsAPI';
import PaymentReceiptModal from '../../../components/payment/PaymentReceiptModal';

export default function RevenueAnalyticsPage() {
  const { user } = useAuth();
  const rawRole = String(user?.role || '').toUpperCase();
  const isAdmin = ['ADMIN', 'SUPER_ADMIN'].includes(rawRole);
  const isService = ['SERVICE_CENTER', 'WORKSHOP'].includes(rawRole);

  const [analytics, setAnalytics] = useState(null);
  const [workshopEarnings, setWorkshopEarnings] = useState(null);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingPayments, setLoadingPayments] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMethod, setFilterMethod] = useState('all');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const [calcBase, setCalcBase] = useState(2500);
  const [calcDistance, setCalcDistance] = useState(7.5);

  const loadData = async () => {
    try {
      setLoading(true);
      setLoadingPayments(true);

      const res = await paymentsAPI.getRevenueAnalytics();
      if (res.role === 'SERVICE_CENTER' || isService) {
        setWorkshopEarnings(res.earnings || null);
        setPayments(res.payments || []);
      } else {
        setAnalytics(res.analytics || null);
        const historyRes = await paymentsAPI.getHistory(1, 100).catch(() => ({ payments: [] }));
        setPayments(historyRes.payments || []);
      }
    } catch (err) {
      console.error('Failed to load financial earnings data:', err);
    } finally {
      setLoading(false);
      setLoadingPayments(false);
    }
  };

  useEffect(() => {
    if (isAdmin || isService) {
      loadData();
    }
  }, [isAdmin, isService]);

  if (!isAdmin && !isService) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-2xs space-y-2">
        <h3 className="text-base font-extrabold text-slate-900">Restricted Financial Module</h3>
        <p className="text-xs text-slate-500">
          This earnings and financial dashboard is accessible to verified service centers and platform administrators.
        </p>
      </div>
    );
  }

  const filteredPayments = payments.filter(p => {
    const q = search.toLowerCase();
    const matchesSearch = 
      (p.transaction_id || '').toLowerCase().includes(q) ||
      (p.payer_name || '').toLowerCase().includes(q) ||
      (p.first_name || '').toLowerCase().includes(q) ||
      (p.last_name || '').toLowerCase().includes(q) ||
      (p.service_center_name || '').toLowerCase().includes(q);
    const matchesMethod = filterMethod === 'all' || p.payment_method === filterMethod;
    return matchesSearch && matchesMethod;
  });


  if (isService) {
    const totalEarnings = Number(workshopEarnings?.total_earnings ?? 0);
    const completedOrders = Number(workshopEarnings?.total_completed_orders ?? payments.length);
    const grossInvoiced = Number(workshopEarnings?.gross_invoiced ?? 0);
    const avgPerOrder = completedOrders > 0 ? Math.round(totalEarnings / completedOrders) : 0;

    return (
      <div className="space-y-6">
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 via-slate-800 to-blue-950 p-6 rounded-2xl text-white shadow-md">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Workshop Earnings & Payouts
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-tight">
              My Workshop Earnings
            </h1>
            <p className="text-xs text-slate-300">
              Clear breakdown of your net payouts, completed service appointments, and emergency roadside rescues.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadData}
              disabled={loading}
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Earnings</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          <div className="bg-white rounded-2xl p-5 border border-emerald-200/80 shadow-2xs space-y-1.5 hover:border-emerald-300 transition-colors bg-gradient-to-b from-emerald-50/30 to-white">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Total Net Earnings
              </span>
              <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                PKR
              </div>
            </div>
            <div className="text-2xl font-black text-emerald-700">
              PKR {totalEarnings.toLocaleString()}
            </div>
            <span className="text-[11px] font-semibold text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Total Payout Received</span>
            </span>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-1.5 hover:border-slate-300 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Completed Jobs
              </span>
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              {completedOrders.toLocaleString()}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Paid services & emergency rescues
            </span>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-1.5 hover:border-slate-300 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Average Net Payout / Job
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-slate-900">
              PKR {avgPerOrder.toLocaleString()}
            </div>
            <span className="text-[11px] font-medium text-slate-500">
              Net earnings received per job
            </span>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-1.5 hover:border-slate-300 transition-colors">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Payout Settlement Status
              </span>
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
            </div>
            <div className="text-2xl font-black text-emerald-700">
              100% Cleared
            </div>
            <span className="text-[11px] font-medium text-emerald-600 flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Direct Bank & Wallet Settlement</span>
            </span>
          </div>

        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                Payment History & Disbursed Earnings
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Every completed service and emergency roadside order with your net earned payout
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search receipt or customer..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 w-52 font-medium"
                />
              </div>

              <select
                value={filterMethod}
                onChange={(e) => setFilterMethod(e.target.value)}
                className="py-1.5 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-semibold text-slate-700"
              >
                <option value="all">All Payment Methods</option>
                <option value="jazzcash">JazzCash</option>
                <option value="easypaisa">EasyPaisa</option>
                <option value="card">Debit / Credit Card</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Receipt / Order ID</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Service Type</th>
                  <th className="py-3 px-4">Payment Method</th>
                  <th className="py-3 px-4">Payout Status</th>
                  <th className="py-3 px-4 text-right">Your Net Earning</th>
                  <th className="py-3 px-4 text-center">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
                {filteredPayments.length === 0 ? (
                  <tr>
                    <td colSpan="8" className="py-12 text-center text-slate-400">
                      No payments or earnings recorded yet.
                    </td>
                  </tr>
                ) : (
                  filteredPayments.map((p) => {
                    const netEarned = Number(p.net_earned ?? p.service_center_payout ?? p.amount ?? 0);
                    const payerName = p.payer_name || (p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : 'Customer');
                    const bType = p.booking_type === 'emergency_dispatch' ? 'Roadside SOS Rescue' : 'Scheduled Maintenance';

                    return (
                      <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                          {p.transaction_id || `TXN-${p.id?.slice(0, 8)}`}
                        </td>
                        <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                          {p.created_at ? new Date(p.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-900">
                          {payerName}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${
                            p.booking_type === 'emergency_dispatch' 
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-blue-50 text-blue-700 border border-blue-200'
                          }`}>
                            {bType}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 uppercase text-[10px] font-bold text-slate-600">
                          {p.payment_method || 'Online'}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                            <span>Settled</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right font-bold text-emerald-600 text-sm">
                          PKR {netEarned.toLocaleString()}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedReceipt(p)}
                            className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                            title="View Receipt"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {selectedReceipt && (
          <PaymentReceiptModal
            isOpen={!!selectedReceipt}
            onClose={() => setSelectedReceipt(null)}
            payment={selectedReceipt}
          />
        )}

      </div>
    );
  }

  const summary = analytics?.summary || {};
  const gmv = Number(summary.gross_booking_value ?? 0);
  const platformRevenue = Number(summary.total_platform_revenue ?? 0);
  const partnerPayouts = Number(summary.total_service_center_payout ?? 0);
  const totalTx = Number(summary.total_transactions ?? 0);

  return (
    <div className="space-y-6">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900 p-6 rounded-2xl text-white shadow-md">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-blue-400 uppercase tracking-wider">
              Platform Financials
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black tracking-tight">
            Revenue & Workshop Settlement Overview
          </h1>
          <p className="text-xs text-slate-300">
            Platform earnings, money paid to workshops, and completed vehicle service transactions.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white text-xs font-bold rounded-xl border border-white/20 transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Financials</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        
        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-1.5 hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Money Processed
            </span>
            <DollarSign className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            PKR {gmv.toLocaleString()}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Total payments across all services
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-blue-200/80 shadow-2xs space-y-1.5 hover:border-blue-300 transition-colors bg-gradient-to-b from-blue-50/30 to-white">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider">
              AutoTrack Platform Earnings
            </span>
            <TrendingUp className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-2xl font-black text-blue-700">
            PKR {platformRevenue.toLocaleString()}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Platform commissions & booking fees
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-emerald-200/80 shadow-2xs space-y-1.5 hover:border-emerald-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-emerald-700 uppercase tracking-wider">
              Paid to Workshops & Mechanics
            </span>
            <Building2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-2xl font-black text-emerald-700">
            PKR {partnerPayouts.toLocaleString()}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Disbursed to service partners
          </span>
        </div>

        <div className="bg-white rounded-2xl p-5 border border-slate-200 shadow-2xs space-y-1.5 hover:border-slate-300 transition-colors">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Total Completed Orders
            </span>
            <Layers className="w-4 h-4 text-slate-400" />
          </div>
          <div className="text-2xl font-black text-slate-900">
            {totalTx.toLocaleString()}
          </div>
          <span className="text-[11px] font-medium text-slate-500">
            Successfully completed jobs
          </span>
        </div>

      </div>

      <div className="bg-white rounded-2xl p-6 border border-slate-200 shadow-2xs space-y-4">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900">Platform Rate Guidelines</h3>
          <p className="text-xs text-slate-500">Clear breakdown of how payments and workshop payouts are handled</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <p className="text-[11px] text-slate-500">
              Standard platform fee on completed workshop maintenance and diagnostic services.
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <div className="text-xs font-extrabold text-slate-900">PKR 100 Visiting Service Charge</div>
            <p className="text-[11px] text-slate-500">
              Standard service fee regardless of distance for inspection visits and diagnostics.
            </p>
          </div>
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
            <div className="text-xs font-extrabold text-slate-900">PKR 50 Convenience Tech Fee</div>
            <p className="text-[11px] text-slate-500">
              Fixed platform fee per online booking for automated tracking and digital invoices.
            </p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-extrabold text-slate-900">
              All Completed Transactions
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Live ledger of customer payments across all workshops and rescue teams
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search transaction or workshop..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 w-56 font-medium"
              />
            </div>

            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="py-1.5 px-3 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500 font-semibold text-slate-700"
            >
              <option value="all">All Methods</option>
              <option value="jazzcash">JazzCash</option>
              <option value="easypaisa">EasyPaisa</option>
              <option value="card">Card</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200/80 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Transaction ID</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Workshop</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4 text-right">Customer Total</th>
                <th className="py-3 px-4 text-right">Workshop Share</th>
                <th className="py-3 px-4 text-right">Platform Share</th>
                <th className="py-3 px-4 text-center">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium text-slate-700">
              {filteredPayments.length === 0 ? (
                <tr>
                  <td colSpan="9" className="py-12 text-center text-slate-400">
                    No transactions found.
                  </td>
                </tr>
              ) : (
                filteredPayments.map((p) => {
                  const gross = Number(p.amount ?? 0);
                  const workshopShare = Number(p.service_center_payout ?? (gross * 0.9));
                  const platformShare = Number(p.platform_revenue ?? (gross - workshopShare));
                  const workshopName = p.service_center_name || 'Partner Workshop';
                  const payerName = p.payer_name || (p.first_name ? `${p.first_name} ${p.last_name || ''}`.trim() : 'Customer');

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {p.transaction_id || `TXN-${p.id?.slice(0, 8)}`}
                      </td>
                      <td className="py-3.5 px-4 text-slate-500 whitespace-nowrap">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }) : 'N/A'}
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-slate-900">
                        {workshopName}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {payerName}
                      </td>
                      <td className="py-3.5 px-4 uppercase text-[10px] font-bold text-slate-600">
                        {p.payment_method || 'Online'}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-slate-900">
                        PKR {gross.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-emerald-600 font-semibold">
                        PKR {workshopShare.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-right text-blue-600 font-semibold">
                        PKR {platformShare.toLocaleString()}
                      </td>
                      <td className="py-3.5 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(p)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors cursor-pointer"
                          title="View Receipt"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedReceipt && (
        <PaymentReceiptModal
          isOpen={!!selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
          payment={selectedReceipt}
        />
      )}

    </div>
  );
}
