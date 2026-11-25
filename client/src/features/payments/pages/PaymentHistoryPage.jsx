import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  Search, 
  Filter, 
  FileText, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  Loader, 
  Calendar, 
  DollarSign, 
  ShieldCheck,
  Building2,
  Car
} from 'lucide-react';
import { paymentsAPI } from '../../../services/paymentsAPI';
import PaymentReceiptModal from '../../../components/payment/PaymentReceiptModal';

export default function PaymentHistoryPage() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [filterMethod, setFilterMethod] = useState('all');
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const res = await paymentsAPI.getHistory(1, 50);
      setPayments(res.payments || []);
    } catch (err) {
      console.error('Failed to load payments:', err);
      setError(err.response?.data?.error || 'Failed to fetch transaction history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayments();
  }, []);

  const filteredPayments = payments.filter(p => {
    const matchesSearch = 
      (p.transaction_id || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.payer_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (p.service_center_name || '').toLowerCase().includes(search.toLowerCase());
    const matchesMethod = filterMethod === 'all' || p.payment_method === filterMethod;
    return matchesSearch && matchesMethod;
  });

  const totalSpent = payments.reduce((acc, p) => acc + (Number(p.amount) || 0), 0);

  return (
    <div className="space-y-6">
      
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-blue-100 text-blue-600">
              <CreditCard className="w-5 h-5" />
            </span>
            <h1 className="text-lg font-extrabold text-slate-900 tracking-tight">
              Payments & Receipts
            </h1>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            View your booking payments, workshop charges, and download receipts
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-right">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">Total Paid</span>
            <span className="text-sm font-extrabold text-slate-900">PKR {totalSpent.toLocaleString()}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-3 bg-white p-3 rounded-2xl border border-slate-200 shadow-2xs">
        <div className="relative flex-1 w-full">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by transaction ID, workshop, or customer..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-4 py-2 text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:border-blue-500"
          />
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto">
          <Filter className="w-3.5 h-3.5 text-slate-400" />
          <select
            value={filterMethod}
            onChange={(e) => setFilterMethod(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 font-semibold focus:outline-none focus:border-blue-500"
          >
            <option value="all">All Payment Methods</option>
            <option value="jazzcash">JazzCash</option>
            <option value="easypaisa">EasyPaisa</option>
            <option value="card">Debit / Credit Card</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-slate-500 flex flex-col items-center justify-center gap-2">
            <Loader className="w-6 h-6 animate-spin text-blue-600" />
            <span className="text-xs font-semibold">Loading payments...</span>
          </div>
        ) : error ? (
          <div className="p-6 text-center text-xs text-rose-600">{error}</div>
        ) : filteredPayments.length === 0 ? (
          <div className="py-16 text-center text-slate-400 text-xs space-y-2">
            <CreditCard className="w-10 h-10 text-slate-300 mx-auto" />
            <p>No payment records found.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-200 text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                  <th className="py-3 px-4">Transaction ID</th>
                  <th className="py-3 px-4">Booking / Service</th>
                  <th className="py-3 px-4">Workshop</th>
                  <th className="py-3 px-4">Gateway</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {filteredPayments.map((p) => {
                  const amount = Number(p.amount || 0);
                  const isSuccess = p.payment_status === 'completed' || p.payment_status === 'authorized';

                  return (
                    <tr key={p.id} className="hover:bg-slate-50/60 transition-colors">
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {p.transaction_id}
                        <span className="block text-[10px] font-sans font-normal text-slate-400">
                          {new Date(p.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-semibold text-slate-900 block capitalize">
                          {p.booking_type === 'emergency' ? 'SOS Roadside Rescue' : 'Regular Maintenance Slot'}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          Ref: #{p.booking_id || p.id}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-slate-800">
                        {p.service_center_name || 'Authorized Service Center'}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-slate-100 text-slate-800">
                          {p.payment_method?.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-3.5 px-4 font-extrabold text-slate-900">
                        PKR {amount.toLocaleString()}
                      </td>

                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          isSuccess
                            ? 'text-emerald-600'
                            : 'text-amber-600'
                        }`}>
                          <CheckCircle2 className="w-3 h-3" />
                          <span className="capitalize">{p.payment_status}</span>
                        </span>
                      </td>

                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(p)}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-semibold rounded-lg transition-colors inline-flex items-center gap-1 text-[11px] cursor-pointer"
                        >
                          <FileText className="w-3 h-3" />
                          <span>Receipt</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedReceipt && (
        <PaymentReceiptModal
          payment={selectedReceipt}
          onClose={() => setSelectedReceipt(null)}
        />
      )}

    </div>
  );
}
