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

export default function WorkflowSection() {
  return (
    <section id="transfer" className="py-16 bg-slate-50 border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="mb-14">
          <div className="max-w-3xl mb-8 reveal-on-scroll">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-100/80 border border-blue-200 mb-2.5 shadow-2xs">
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-600" />
              <span>Ownership Transfer</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Vehicle Ownership <span className="text-blue-600">Transfer</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Easily transfer vehicle ownership to another driver or buyer. The full service history stays permanently with the vehicle.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            
            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all hover:border-blue-300 group reveal-on-scroll stagger-1">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center mb-3.5 shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform">
                1
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                Start Transfer
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Select your car and enter the buyer's email or phone number to begin the transfer.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all hover:border-blue-300 group reveal-on-scroll stagger-2">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center mb-3.5 shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform">
                2
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                Instant Notification
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                The recipient receives an in-app alert and email to review the vehicle details.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all hover:border-blue-300 group reveal-on-scroll stagger-3">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center mb-3.5 shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform">
                3
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                Review & Confirm
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                The buyer inspects the past maintenance logs and confirms the ownership transfer.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all hover:border-blue-300 group reveal-on-scroll stagger-4">
              <div className="w-9 h-9 rounded-xl bg-blue-600 text-white font-black text-sm flex items-center justify-center mb-3.5 shadow-sm shadow-blue-500/20 group-hover:scale-105 transition-transform">
                4
              </div>
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                Ownership Updated
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                The vehicle is transferred immediately with its complete verified service log intact.
              </p>
            </div>

          </div>
        </div>

        <div id="maintenance-flow" className="pt-8 border-t border-slate-200 scroll-mt-14">
          <div className="max-w-3xl mb-8 reveal-on-scroll">
            <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 mb-2.5 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-blue-600" />
              <span>Maintenance Scheduling</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Maintenance Scheduling & <span className="text-blue-600">Booking Flow</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1.5">
              Stay on top of service intervals and book convenient appointments with local workshops.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-blue-300 transition-all reveal-on-scroll stagger-1">
              <div className="flex items-center gap-3 mb-3.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-sm shadow-xs">
                  <Clock className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Routine Reminders
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Timely reminders based on days and kilometers for oil changes, brake checks, and periodic inspections.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-blue-300 transition-all reveal-on-scroll stagger-2">
              <div className="flex items-center gap-3 mb-3.5">
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold text-sm shadow-xs">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Workshop Confirmation
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                The repair shop reviews your appointment request and confirms the date and time.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs hover:shadow-md hover:border-blue-300 transition-all reveal-on-scroll stagger-3">
              <div className="flex items-center gap-3 mb-3.5">
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center font-bold text-sm shadow-xs">
                  <RefreshCw className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-slate-900">
                  Flexible Rescheduling
                </h3>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                If the workshop is busy, they can propose a convenient alternative time slot that fits your schedule.
              </p>
            </div>

          </div>
        </div>

      </div>
    </section>
  );
}
