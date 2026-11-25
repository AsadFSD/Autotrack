import React from 'react';
import {
  Car,
  Wrench,
  MapPin,
  ArrowRight,
  Search,
  Navigation,
  CheckCircle2,
  Calendar,
  Shield,
  FileText
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function HeroSection({
  searchQuery,
  onSearchChange,
  onDetectLocation,
  locationLoading,
  userCoords,
  detectedCity,
  onSetCity
}) {
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const el = document.getElementById('service-centers');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative bg-slate-950 text-white pt-12 pb-20 lg:py-24 overflow-hidden border-b border-slate-800">
      <div className="hidden sm:block absolute -top-24 left-1/4 w-96 h-96 bg-blue-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="hidden sm:block absolute top-1/3 -right-24 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="hidden sm:block absolute -bottom-24 left-1/3 w-80 h-80 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />

      <div className="absolute inset-0 bg-[radial-gradient(#38bdf8_1px,transparent_1px)] [background-size:28px_28px] opacity-10 pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center space-y-6">

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-500/10 border border-blue-500/20 text-blue-400 shadow-sm backdrop-blur-md animate-fade-in">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
            </span>
            <Wrench className="w-3.5 h-3.5 text-blue-400" />
            <span>Vehicle Service History Management System (Vehicle doctor)</span>
          </div>

          <h1 className="text-3xl sm:text-5xl lg:text-6xl font-black tracking-tight text-white leading-tight animate-fade-up">
            Keep Your Car in Top Shape & Find <span className="text-blue-500">Trusted Workshops</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto animate-fade-up">
            One simple place for vehicle owners and repair shops. Keep track of your complete digital service history, get timely maintenance reminders, and find certified local workshops.
          </p>

          {detectedCity ? (
            <div className="flex justify-center animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 shadow-sm backdrop-blur-md">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
                <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                <span>Nearest City: <strong className="text-white font-bold">{detectedCity}</strong></span>
              </div>
            </div>
          ) : (
            <div className="flex justify-center animate-fade-up">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-blue-500/10 border border-blue-500/20 text-blue-300 shadow-sm backdrop-blur-md">
                <MapPin className="w-3.5 h-3.5 text-blue-400" />
                <span>{locationLoading ? 'Finding Nearest City...' : 'Showing Certified Repair Shops'}</span>
              </div>
            </div>
          )}

          <div className="pt-2 max-w-2xl mx-auto animate-fade-up">
            <form
              onSubmit={handleSearchSubmit}
              className="bg-slate-900/90 border border-slate-800 rounded-2xl p-2 sm:p-3 shadow-2xl backdrop-blur-md flex flex-col sm:flex-row gap-2 ring-1 ring-white/10"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-blue-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search service center name, address, or city..."
                  className="w-full bg-slate-950/80 border border-slate-800 focus:border-blue-500 rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none transition-colors"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDetectLocation}
                  disabled={locationLoading}
                  className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-xl border border-slate-700 transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shadow-sm"
                  title="Detect GPS location to find nearest workshops"
                >
                  <Navigation className={`w-3.5 h-3.5 text-blue-400 ${locationLoading ? 'animate-spin' : ''}`} />
                  <span className="text-slate-200">{locationLoading ? 'Locating...' : (detectedCity ? `Near ${detectedCity}` : 'Near Me')}</span>
                </button>

                <button
                  type="submit"
                  className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shadow-md shadow-blue-600/25"
                >
                  <span>Search</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>
          </div>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-3.5 animate-fade-up">
            <Link
              to="/register"
              className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-blue-600/25 hover:scale-102"
            >
              <Car className="w-4 h-4 text-blue-200" />
              <span>Register as Vehicle Owner</span>
            </Link>

            <Link
              to="/service-center/signup"
              className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold rounded-xl transition-all flex items-center gap-2 shadow-lg shadow-emerald-600/25 hover:scale-102"
            >
              <Wrench className="w-4 h-4 text-emerald-100" />
              <span>Register Service Center</span>
            </Link>

            <Link
              to="/login"
              className="px-4 py-2.5 bg-slate-900/80 hover:bg-slate-800 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-slate-800 transition-colors backdrop-blur-sm"
            >
              <span>Sign In</span>
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
}
