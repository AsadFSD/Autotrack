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
  detectedCity 
}) {
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const el = document.getElementById('service-centers');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <section className="relative bg-slate-900 text-white pt-10 pb-16 lg:py-18 overflow-hidden border-b border-slate-800">
      {/* Background Grid Pattern */}
      <div className="absolute inset-0 bg-[radial-gradient(#1e293b_1px,transparent_1px)] [background-size:24px_24px] opacity-40 pointer-events-none" />

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto text-center space-y-5">
          
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-slate-800 border border-slate-700 text-slate-300">
            <Wrench className="w-3.5 h-3.5 text-blue-400" />
            <span>Vehicle Maintenance and Service History Management System</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
            Manage Vehicle Maintenance & Locate Service Centers
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl mx-auto">
            A centralized platform for vehicle owners and service centers to maintain service records, schedule maintenance reminders, track ownership history, and discover nearby workshop facilities.
          </p>

          {/* Quick Search & Location Bar */}
          <div className="pt-2 max-w-2xl mx-auto">
            <form 
              onSubmit={handleSearchSubmit} 
              className="bg-slate-800/90 border border-slate-700 rounded-2xl p-2 sm:p-3 shadow-xl backdrop-blur-sm flex flex-col sm:flex-row gap-2"
            >
              <div className="relative flex-1 flex items-center">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Search service center name, address, or city..."
                  className="w-full bg-slate-900/90 border border-slate-700 rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-blue-500 transition-colors"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onDetectLocation}
                  disabled={locationLoading}
                  className="px-3.5 py-2.5 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-slate-200 text-xs font-semibold rounded-xl border border-slate-600 transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  title="Detect GPS location to find nearest workshops"
                >
                  <Navigation className={`w-3.5 h-3.5 text-cyan-400 ${locationLoading ? 'animate-spin' : ''}`} />
                  <span>{locationLoading ? 'Locating...' : (detectedCity ? `Near ${detectedCity}` : 'Near Me')}</span>
                </button>

                <button
                  type="submit"
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer shadow-xs"
                >
                  <span>Search</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </form>

            {userCoords && (
              <p className="text-[11px] text-slate-400 mt-2 flex items-center justify-center gap-1">
                <MapPin className="w-3 h-3 text-emerald-400" />
                <span>GPS Location active ({userCoords.lat.toFixed(3)}, {userCoords.lng.toFixed(3)}) • Sorting service centers by distance</span>
              </p>
            )}
          </div>

          {/* Quick Registration & Login Links */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/register"
              className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold rounded-xl transition-colors flex items-center gap-1.5 shadow-xs"
            >
              <Car className="w-4 h-4" />
              <span>Register as Vehicle Owner</span>
            </Link>

            <Link
              to="/service-center/signup"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs sm:text-sm font-semibold rounded-xl border border-slate-700 transition-colors flex items-center gap-1.5"
            >
              <Wrench className="w-4 h-4 text-emerald-400" />
              <span>Register Service Center</span>
            </Link>

            <Link
              to="/login"
              className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs sm:text-sm font-semibold rounded-xl border border-slate-700 transition-colors"
            >
              <span>Sign In</span>
            </Link>
          </div>

        </div>
      </div>
    </section>
  );
}
