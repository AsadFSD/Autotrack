import React from 'react';
import { 
  Calendar, 
  ChevronRight, 
  Star, 
  ShieldCheck, 
  Wrench, 
  Clock, 
  CheckCircle,
  Sparkles,
  Award,
  LayoutDashboard,
  ArrowRightLeft
} from 'lucide-react';
import { Link } from 'react-router-dom';
import SearchWidget from './SearchWidget';

export default function Hero({ onOpenBooking = () => {}, onSearch = () => {} }) {
  return (
    <section id="hero" className="relative pt-8 pb-16 md:pt-12 md:pb-24 overflow-hidden hero-gradient">
      
      {/* Background Decorative Blur Blobs */}
      <div className="absolute top-10 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-gradient-to-tr from-blue-300/30 via-cyan-200/20 to-purple-200/20 blur-3xl pointer-events-none -z-10 rounded-full" />
      
      <div className="app-root">
        
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          
          {/* Left Column: Headlines & Search Widget */}
          <div className="lg:col-span-7 space-y-8 md:space-y-6">
            
            {/* Trust Eyebrow Badge */}
            <div className="inline-flex items-center gap-2 bg-white/90 backdrop-blur-md border border-slate-200 px-3.5 py-1.5 rounded-full text-xs font-bold text-slate-700 shadow-xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 fill-blue-600" />
              Trusted Vehicle Care Platform
            </div>

            {/* Hero Headline */}
            <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-5xl font-black text-slate-900 tracking-tight leading-[1.15]">
              AutoTrack powers smarter vehicle maintenance <br className="hidden sm:block" />
              <span className="bg-gradient-to-r from-blue-600 via-cyan-500 to-indigo-600 bg-clip-text text-transparent">
                with transparent pricing & verified service partners
              </span>
            </h1>

            {/* Subheading */}
            <p className="text-base sm:text-lg text-slate-600 max-w-2xl font-normal leading-relaxed">
              One platform for booking workshops, tracking service history, managing ownership transfers, and getting fixed PKR estimates from certified mechanics.
            </p>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              <Link
                to="/dashboard"
                className="w-full sm:w-auto px-6 py-3.5 rounded-xl text-sm font-extrabold text-white bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 shadow-lg shadow-blue-500/25 hover:shadow-xl hover:shadow-blue-500/35 transition-all flex items-center gap-2 justify-center cursor-pointer transform active:scale-95"
              >
                <LayoutDashboard className="w-4 h-4" />
                Open Owner Portal
                <ChevronRight className="w-4 h-4" />
              </Link>

              <button
                onClick={() => onOpenBooking()}
                className="w-full sm:w-auto px-5 py-3.5 rounded-xl text-sm font-semibold text-slate-700 bg-white hover:bg-slate-50 border border-slate-200 hover:border-slate-300 shadow-xs transition-all flex items-center gap-1.5 justify-center cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-blue-600" />
                Book Service
              </button>
            </div>

            {/* Instant Search / Filter Widget */}
            <div className="pt-3">
              <SearchWidget onSearch={onSearch} />
            </div>

          </div>

          {/* Right Column: Hero Visual Graphic with Interactive Cards */}
          <div className="lg:col-span-5 relative">
            <div className="relative mx-auto max-w-md lg:max-w-none">
              
              {/* Main Card Graphic Container */}
              <div className="relative bg-gradient-to-b from-slate-900 to-slate-800 rounded-3xl p-6 md:p-8 text-white shadow-2xl shadow-slate-900/20 border border-slate-700/60 overflow-hidden">
                
                {/* Background Grid Pattern */}
                <div className="absolute inset-0 hero-dot-grid pointer-events-none" />

                {/* Top Status Header */}
                <div className="flex items-center justify-between pb-6 border-b border-slate-700/80 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-2xl bg-blue-500/20 border border-blue-400/30 flex items-center justify-center text-blue-400">
                      <Wrench className="w-6 h-6" />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-white">AutoTrack Flagship Workshop</h3>
                      <p className="text-xs text-slate-400">Gulberg III, Lahore • Branch Capacity: 74%</p>
                    </div>
                  </div>
                  <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs px-2.5 py-1 rounded-full font-semibold flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Active Station
                  </span>
                </div>

                {/* Vehicle Health Card Sample */}
                <div className="py-6 space-y-4 relative z-10">
                  
                  <div className="bg-slate-800/80 rounded-2xl p-4 border border-slate-700">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-xs font-semibold uppercase text-cyan-400 tracking-wider">
                          SRS Canonical Service Event
                        </span>
                        <h4 className="font-bold text-slate-100 text-sm">15,000 KM Maintenance & Inspection</h4>
                      </div>
                      <span className="text-base font-extrabold text-white">Rs. 3,499</span>
                    </div>

                    <div className="space-y-1.5 text-xs text-slate-300">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Unique 17-Char VIN Record Linkage</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Technician Member Attribution & Trust Score (+1)</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Immutable Audit Log Entry in UTC</span>
                      </div>
                    </div>
                  </div>

                  {/* Rating & Mechanic Card */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/80">
                      <div className="flex items-center gap-1 text-amber-400 mb-1">
                        {[...Array(5)].map((_, i) => (
                          <Star key={i} className="w-3.5 h-3.5 fill-amber-400" />
                        ))}
                      </div>
                      <p className="text-xs font-bold text-white">4.9 / 5.0 Rating</p>
                      <p className="text-xs text-slate-400">Verified Station Rating</p>
                    </div>

                    <div className="bg-slate-800/80 rounded-xl p-3 border border-slate-700/80">
                      <div className="flex items-center gap-1 text-cyan-400 mb-1">
                        <ArrowRightLeft className="w-4 h-4" />
                        <span className="text-xs font-bold text-white">Ownership Transfer</span>
                      </div>
                      <p className="text-xs text-slate-300">Transfer Audit Trail</p>
                      <p className="text-xs text-slate-400 font-mono">VIN Verified</p>
                    </div>
                  </div>

                </div>

                {/* Bottom Live Slot Confirmation */}
                <div className="pt-4 border-t border-slate-700/80 flex items-center justify-between text-xs text-slate-300 relative z-10">
                  <span className="flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-cyan-400" />
                    Slot Status: <strong className="text-white">Counter-Offer Flow Active</strong>
                  </span>
                  <Link 
                    to="/dashboard?role=owner"
                    className="bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
                  >
                    Open Owner Portal
                  </Link>
                </div>

              </div>

              {/* Floating Badge 1 - Top Right */}
              <div className="absolute -top-4 -right-4 bg-white rounded-2xl p-3 shadow-xl border border-slate-100 hidden sm:flex items-center gap-3 animate-float z-30">
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center font-bold">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">Fixed PKR Currency</p>
                  <p className="text-xs text-slate-500">PKR Thousands Formatting</p>
                </div>
              </div>

              {/* Floating Badge 2 - Bottom Left */}
              <div className="absolute -bottom-5 -left-4 bg-white rounded-2xl p-3 shadow-xl border border-slate-100 hidden sm:flex items-center gap-3 z-30">
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center font-bold">
                  <LayoutDashboard className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900">RBAC Role System</p>
                  <p className="text-xs text-slate-500">Owner, Service & Admin</p>
                </div>
              </div>

            </div>
          </div>

        </div>

      </div>
    </section>
  );
}
