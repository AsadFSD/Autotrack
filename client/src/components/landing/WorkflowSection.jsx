import React from 'react';
import { 
  ArrowRightLeft, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  ShieldCheck, 
  Send, 
  UserCheck, 
  HelpCircle,
  FileCheck,
  Building2,
  RefreshCw
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function WorkflowSection() {
  return (
    <section id="transfer" className="py-14 bg-slate-50 border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Ownership Transfer Process */}
        <div className="mb-14">
          <div className="max-w-3xl mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 mb-2">
              <ArrowRightLeft className="w-3.5 h-3.5" />
              <span>SRS Section 3.4</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Vehicle Ownership Transfer Lifecycle
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Vehicle owners can initiate transfers to registered users or email recipients. The ownership history is permanently preserved.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center mb-3">
                1
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 mb-1">
                Initiate Transfer
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Owner selects vehicle and enters recipient email or phone along with a mandatory transfer reason.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center mb-3">
                2
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 mb-1">
                Recipient Notification
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Pending record is generated. Recipient receives in-app and email notification to review the request.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="w-8 h-8 rounded-lg bg-blue-600 text-white font-bold text-xs flex items-center justify-center mb-3">
                3
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 mb-1">
                Accept or Reject
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Recipient reviews vehicle history and chooses to accept or reject the pending ownership transfer.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
              <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center mb-3">
                4
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-slate-900 mb-1">
                Audit Record Logged
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Previous ownership row is closed, active owner is updated, and an immutable audit log entry is persisted.
              </p>
            </div>

          </div>
        </div>

        {/* Maintenance Scheduling & Counter-Offer Flow */}
        <div id="maintenance-flow" className="pt-6 border-t border-slate-200 scroll-mt-14">
          <div className="max-w-3xl mb-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 mb-2">
              <Calendar className="w-3.5 h-3.5" />
              <span>SRS Section 3.6</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Maintenance Scheduling & Counter-Offer Flow
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Time and mileage interval tracking with service center response management and alternative slot suggestions.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs">
                  <Clock className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Interval Reminders
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Tracks days and kilometers remaining for periodic maintenance tasks (oil change, brake inspection, spark plugs, filters) and generates reminders.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-xs">
                  <Building2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Service Center Response
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Service center staff review incoming requests on their dashboard and can Accept, Reject, or Reschedule with a proposed alternative date.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <div className="flex items-center gap-2 mb-3">
                <div className="w-8 h-8 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-xs">
                  <RefreshCw className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-slate-900">
                  Counter-Offer Selection
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                If a workshop is busy at a requested slot, alternate slot suggestions are presented to the vehicle owner to accept or request another date.
              </p>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
