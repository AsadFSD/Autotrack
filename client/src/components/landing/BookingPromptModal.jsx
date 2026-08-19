import React from 'react';
import { 
  X, 
  Building2, 
  MapPin, 
  Calendar, 
  Clock, 
  Car, 
  UserPlus, 
  LogIn, 
  ArrowRight,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';

export default function BookingPromptModal({ center, isOpen, onClose }) {
  const navigate = useNavigate();
  if (!isOpen || !center) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative">
        
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-slate-700 p-1 rounded-lg hover:bg-slate-100 transition-colors"
          aria-label="Close dialog"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold">
            <Building2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Schedule Service Slot
            </h3>
            <p className="text-xs text-slate-500">
              {center.name} • {center.city}
            </p>
          </div>
        </div>

        {/* Center Details Summary */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 mb-5 text-xs text-slate-600 space-y-1.5">
          <div className="flex items-center gap-2">
            <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span className="truncate">{center.address || center.city}</span>
          </div>
          {center.phone && (
            <div className="flex items-center gap-2">
              <span className="font-medium text-slate-700">Contact:</span>
              <span>{center.phone}</span>
            </div>
          )}
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-700">Services:</span>
            <span>{(center.services_supported || center.specialties || ['Maintenance', 'Repair']).join(', ')}</span>
          </div>
        </div>

        {/* Prompt message */}
        <div className="mb-6 space-y-2">
          <div className="flex items-start gap-2 bg-blue-50 border border-blue-100 rounded-xl p-3 text-xs text-blue-900">
            <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
            <p>
              To request a scheduled maintenance slot with <strong>{center.name}</strong> and track your service records, please sign in or create a vehicle owner account.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="space-y-2.5">
          <Link
            to="/register"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2 shadow-xs"
          >
            <UserPlus className="w-4 h-4" />
            <span>Create Vehicle Owner Account</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>

          <Link
            to="/login"
            onClick={onClose}
            className="w-full py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-2"
          >
            <LogIn className="w-4 h-4 text-slate-600" />
            <span>Sign In to Existing Account</span>
          </Link>
        </div>

        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={onClose}
            className="text-xs text-slate-400 hover:text-slate-600 transition-colors"
          >
            Cancel
          </button>
        </div>

      </div>
    </div>
  );
}
