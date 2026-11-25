import React, { useState, useEffect, useCallback } from 'react';
import { Clock, Car, Check, X, AlertCircle, ChevronLeft, ChevronRight, User, ShieldCheck } from 'lucide-react';
import { vehiclesAPI } from '../vehiclesAPI';

export default function PendingTransfers({ onCountChange }) {
  const [transfers, setTransfers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [processingId, setProcessingId] = useState(null);
  const limit = 6;

  const loadPendingTransfers = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const result = await vehiclesAPI.getPendingTransfers({ page, limit });
      const items = result.transfers || [];
      setTransfers(items);
      setTotalCount(result.total || items.length);
      setTotalPages(result.totalPages || Math.ceil((result.total || items.length) / limit) || 1);
      if (onCountChange) {
        onCountChange(result.total || items.length);
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to load pending transfers');
      setTransfers([]);
    } finally {
      setLoading(false);
    }
  }, [page, onCountChange]);

  useEffect(() => {
    loadPendingTransfers();
  }, [loadPendingTransfers]);

  const handleAcceptTransfer = async (transfer) => {
    setProcessingId(transfer.id);
    try {
      await vehiclesAPI.acceptTransfer(transfer.vehicle_id, transfer.id);
      const updated = transfers.filter(t => t.id !== transfer.id);
      setTransfers(updated);
      setTotalCount(prev => Math.max(0, prev - 1));
      if (onCountChange) {
        onCountChange(Math.max(0, totalCount - 1));
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to accept transfer');
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectTransfer = async (transfer) => {
    setProcessingId(transfer.id);
    try {
      await vehiclesAPI.rejectTransfer(transfer.vehicle_id, transfer.id);
      const updated = transfers.filter(t => t.id !== transfer.id);
      setTransfers(updated);
      setTotalCount(prev => Math.max(0, prev - 1));
      if (onCountChange) {
        onCountChange(Math.max(0, totalCount - 1));
      }
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || 'Failed to reject transfer');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-2xs">
        <div className="w-8 h-8 border-3 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
        <p className="text-sm font-medium text-slate-500">Checking pending ownership transfers...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-5 text-rose-700 flex items-start gap-3">
        <AlertCircle className="w-5 h-5 mt-0.5 shrink-0 text-rose-500" />
        <div>
          <p className="text-sm font-bold">Transfer Service Notice</p>
          <p className="text-xs mt-0.5 text-rose-600">{error}</p>
          <button 
            onClick={loadPendingTransfers}
            className="mt-3 px-3 py-1.5 bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Retry Fetching
          </button>
        </div>
      </div>
    );
  }

  if (!transfers || transfers.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center shadow-2xs">
        <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
          <Clock className="w-6 h-6" />
        </div>
        <h4 className="text-base font-bold text-slate-800">No Pending Transfers</h4>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
          You have no pending incoming or outgoing vehicle ownership transfer requests waiting for approval.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="p-1 rounded-lg bg-amber-50 text-amber-600">
            <Clock className="w-4 h-4" />
          </span>
          <h3 className="text-sm font-bold text-slate-900">
            Pending Ownership Requests
            <span className="ml-2 px-2 py-0.5 text-xs rounded-full bg-amber-100 text-amber-800 font-semibold">
              {totalCount} awaiting action
            </span>
          </h3>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {transfers.map((transfer) => {
          const vMake = transfer.make || transfer.vehicle?.make || 'Vehicle';
          const vModel = transfer.model || transfer.vehicle?.model || '';
          const vYear = transfer.year || transfer.vehicle?.year || '';
          const vVin = transfer.vin || transfer.vehicle?.vin || 'N/A';
          const senderName = [transfer.from_first_name, transfer.from_last_name].filter(Boolean).join(' ') || transfer.from_email || 'Previous Owner';
          const isProcessing = processingId === transfer.id;

          return (
            <div 
              key={transfer.id} 
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-2xs hover:shadow-xs transition-shadow flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                      <Car className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 leading-tight">
                        {vMake} {vModel} {vYear ? `(${vYear})` : ''}
                      </h4>
                      <p className="text-xs font-mono text-slate-400 mt-0.5">
                        VIN: {vVin}
                      </p>
                    </div>
                  </div>
                  <span className="px-2 py-0.5 text-[11px] font-semibold rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                    Awaiting Action
                  </span>
                </div>

                <div className="bg-slate-50 rounded-xl p-3 space-y-2 mb-4 text-xs border border-slate-100">
                  <div className="flex items-center justify-between text-slate-600">
                    <span className="flex items-center gap-1.5 text-slate-500">
                      <User className="w-3.5 h-3.5" /> Transfer From:
                    </span>
                    <span className="font-semibold text-slate-800">{senderName}</span>
                  </div>

                  {transfer.license_plate && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span className="text-slate-500">License Plate:</span>
                      <span className="font-mono font-bold bg-white px-1.5 py-0.5 rounded border border-slate-200 text-slate-800">
                        {transfer.license_plate}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-slate-600">
                    <span className="text-slate-500">Initiated On:</span>
                    <span className="text-slate-700">
                      {transfer.created_at ? new Date(transfer.created_at).toLocaleDateString() : 'Recent'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                <button
                  onClick={() => handleAcceptTransfer(transfer)}
                  disabled={isProcessing}
                  className="flex-1 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-emerald-400 text-white text-xs font-bold rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{isProcessing ? 'Processing...' : 'Accept Title'}</span>
                </button>

                <button
                  onClick={() => handleRejectTransfer(transfer)}
                  disabled={isProcessing}
                  className="px-3 py-2 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-600 text-xs font-semibold rounded-xl transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Decline</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {totalPages > 1 && (
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={page === 1}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Previous
          </button>
          <span className="text-xs text-slate-500">Page {page} of {totalPages}</span>
          <button
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={page === totalPages}
            className="px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}