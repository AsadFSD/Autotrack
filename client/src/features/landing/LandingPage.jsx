import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { 
  Wrench, 
  Car, 
  ShieldCheck, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  Building2, 
  Layers, 
  Search, 
  FileText, 
  ArrowRight, 
  Compass,
  ArrowRightLeft,
  Activity
} from 'lucide-react';

import Navbar from '../../components/landing/Navbar';
import HeroSection from '../../components/landing/HeroSection';
import WorkshopDirectory from '../../components/landing/WorkshopDirectory';
import FeaturesSection from '../../components/landing/FeaturesSection';
import WorkflowSection from '../../components/landing/WorkflowSection';
import BookingPromptModal from '../../components/landing/BookingPromptModal';
import MaintenanceSchedulingModal from '../../components/maintenance/MaintenanceSchedulingModal';
import { useAuth } from '../../hooks/useAuth';
import { PAKISTAN_CITIES, getNearestPakistaniCity, getUserAccurateLocation, normalizePakistaniCity } from '../../utils/distanceUtils';
import { serviceCentersAPI } from '../servicecenters/serviceCentersAPI';

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  
  const [userCoords, setUserCoords] = useState(null);
  const [detectedCity, setDetectedCity] = useState('');
  const [dbCities, setDbCities] = useState([]);
  const [locationLoading, setLocationLoading] = useState(false);
  const [selectedCenterForBooking, setSelectedCenterForBooking] = useState(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [directScheduleModalOpen, setDirectScheduleModalOpen] = useState(false);
  const [bookingSuccessNotice, setBookingSuccessNotice] = useState('');

  useEffect(() => {
    let isMounted = true;
    serviceCentersAPI.getCities()
      .then((res) => {
        if (!isMounted) return;
        const list = Array.isArray(res?.cities) ? res.cities : [];
        if (list.length > 0) {
          setDbCities(list);
        }
      })
      .catch((err) => {
        console.warn('Could not load database cities:', err.message);
      });
    return () => { isMounted = false; };
  }, []);

  const handleSetCity = useCallback((cityName) => {
    if (!cityName || cityName === 'all') {
      setDetectedCity('');
      return;
    }
    const cityData = PAKISTAN_CITIES[cityName];
    if (cityData) {
      setUserCoords({ lat: cityData.lat, lng: cityData.lng });
      setDetectedCity(cityName);
    } else {
      setDetectedCity(cityName);
    }
  }, []);

  const handleDetectLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      const pos = await getUserAccurateLocation({ forceFresh: false, useSaved: true });
      const rawLat = pos.lat;
      const rawLng = pos.lng;

      const isInPakistan = rawLat >= 23.5 && rawLat <= 37.5 && rawLng >= 60.5 && rawLng <= 78.0;

      const nearestCity = normalizePakistaniCity(pos.city, rawLat, rawLng) || getNearestPakistaniCity(
        rawLat, 
        rawLng, 
        dbCities.length > 0 ? dbCities : null
      );

      if (isInPakistan) {
        setUserCoords({ lat: rawLat, lng: rawLng });
      } else {
        const cityCoords = PAKISTAN_CITIES[nearestCity];
        if (cityCoords) {
          setUserCoords({ lat: cityCoords.lat, lng: cityCoords.lng });
        }
      }
      setDetectedCity(nearestCity);
    } catch (err) {
      console.warn('Geolocation lookup notice:', err.message);
      if (dbCities.length > 0) {
        handleSetCity(dbCities[0]);
      }
    } finally {
      setLocationLoading(false);
    }
  }, [handleSetCity, dbCities]);

  useEffect(() => {
    if (navigator.permissions && navigator.permissions.query) {
      navigator.permissions.query({ name: 'geolocation' }).then((result) => {
        if (result.state === 'granted') {
          handleDetectLocation();
        }
      }).catch(() => {});
    }
  }, [handleDetectLocation]);

  const handleSelectCenter = (center) => {
    setSelectedCenterForBooking(center);
    if (isAuthenticated) {
      setDirectScheduleModalOpen(true);
    } else {
      setBookingModalOpen(true);
    }
  };

  const handleQuickBookClick = () => {
    if (isAuthenticated) {
      setSelectedCenterForBooking(null);
      setDirectScheduleModalOpen(true);
    } else {
      const el = document.getElementById('service-centers');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      
      <Navbar />
      <HeroSection 
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onDetectLocation={handleDetectLocation}
        locationLoading={locationLoading}
        userCoords={userCoords}
        detectedCity={detectedCity}
        onSetCity={handleSetCity}
      />

      {isAuthenticated && (
        <div className="bg-gradient-to-r from-blue-600 to-indigo-700 text-white py-3.5 px-4 shadow-md sticky top-[57px] z-30 border-b border-blue-500">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-center sm:text-left">
              <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4 text-blue-200" />
              </div>
              <div>
                <p className="text-xs font-bold text-white">
                  Welcome back, {user?.name || user?.email || 'Vehicle Owner'}!
                </p>
                <p className="text-[11px] text-blue-100">
                  Schedule vehicle maintenance or emergency service directly from the landing page.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleQuickBookClick}
                className="px-4 py-2 bg-white text-blue-700 hover:bg-blue-50 text-xs font-extrabold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Wrench className="w-3.5 h-3.5 text-blue-600" />
                <span>Quick Book Maintenance Slot</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {bookingSuccessNotice && (
        <div className="max-w-7xl mx-auto px-4 pt-4">
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-between gap-3 text-xs text-emerald-900 shadow-sm animate-fadeIn">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <span className="font-semibold">{bookingSuccessNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setBookingSuccessNotice('')}
              className="text-emerald-700 hover:text-emerald-900 text-xs font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      <WorkshopDirectory 
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        userCoords={userCoords}
        detectedCity={detectedCity}
        availableCities={dbCities}
        onSetCity={handleSetCity}
        onDetectLocation={handleDetectLocation}
        locationLoading={locationLoading}
        onSelectCenterForBooking={handleSelectCenter}
      />

      <FeaturesSection />
      <WorkflowSection />

      <section id="portals" className="py-16 bg-slate-950 text-white border-b border-slate-800 scroll-mt-14 relative overflow-hidden">
        <div className="hidden sm:block absolute top-0 right-1/4 w-80 h-80 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="hidden sm:block absolute bottom-0 left-1/4 w-80 h-80 bg-emerald-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 pb-5 border-b border-slate-800 gap-4 reveal-on-scroll">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-blue-400 bg-blue-500/10 border border-blue-500/20 mb-2.5 shadow-2xs">
                <Compass className="w-3.5 h-3.5 text-blue-400" />
                <span>Account Access</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                AutoTrack <span className="text-blue-500">Portals</span>
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1.5">
                Sign in or register according to your account type.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/register"
                className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 shadow-md shadow-blue-600/25"
              >
                <span>Register Account</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
            
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:border-blue-500/50 hover:shadow-xl transition-all group reveal-on-scroll stagger-1">
              <div>
                <div className="w-12 h-12 rounded-xl bg-blue-500/15 border border-blue-500/20 text-blue-400 flex items-center justify-center mb-4.5 shadow-sm shadow-blue-500/10 group-hover:scale-105 transition-transform">
                  <Car className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  Vehicle Owner Portal
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-5">
                  View your vehicles, track complete service history, receive maintenance reminders, and transfer ownership easily.
                </p>
                <div className="space-y-2 text-xs text-slate-300 border-t border-slate-800 pt-4 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Manage multiple registered vehicles</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>View upcoming maintenance reminders</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-blue-400 shrink-0" />
                    <span>Transfer ownership with verified history</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <Link
                  to="/login"
                  className="py-2.5 px-3 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/dashboard"
                  className="py-2.5 px-3 text-center bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1 shadow-sm shadow-blue-600/25"
                >
                  <span>Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:border-emerald-500/50 hover:shadow-xl transition-all group reveal-on-scroll stagger-2">
              <div>
                <div className="w-12 h-12 rounded-xl bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4.5 shadow-sm shadow-emerald-500/10 group-hover:scale-105 transition-transform">
                  <Building2 className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white mb-2">
                  Service Center Portal
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed mb-5">
                  Log service records, manage customer appointments, propose alternative slots, and assign staff members to repairs.
                </p>
                <div className="space-y-2 text-xs text-slate-300 border-t border-slate-800 pt-4 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Create & update verified service records</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Manage customer bookings & schedules</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Manage workshop members and assignments</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <Link
                  to="/service-center/signup"
                  className="py-2.5 px-3 text-center bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl transition-all shadow-sm shadow-emerald-600/25"
                >
                  Register Center
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    if (isAuthenticated) {
                      navigate('/dashboard/service-centers');
                    } else {
                      navigate('/login', { state: { from: { pathname: '/dashboard/service-centers' } } });
                    }
                  }}
                  className="py-2.5 px-3 text-center bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold rounded-xl border border-slate-700 transition-colors flex items-center justify-center gap-1 cursor-pointer"
                >
                  <span>Center Directory</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>

        </div>
      </section>

      <footer className="bg-slate-900 text-slate-400 text-xs pt-12 pb-8 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
            <div className="space-y-3 md:col-span-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                  <Wrench className="w-3.5 h-3.5" />
                </div>
                <span className="text-base font-bold text-white tracking-tight">AutoTrack</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Simple vehicle care and service tracking for vehicle owners and workshops.
              </p>
            </div>

            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                Features
              </h4>
              <ul className="space-y-2">
                <li><a href="#service-centers" className="hover:text-white transition-colors">Nearby Service Centers</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Vehicle Records</a></li>
                <li><a href="#features" className="hover:text-white transition-colors">Digital Service History</a></li>
                <li><a href="#transfer" className="hover:text-white transition-colors">Ownership Transfer</a></li>
                <li><a href="#maintenance-flow" className="hover:text-white transition-colors">Maintenance Schedules</a></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                Portals
              </h4>
              <ul className="space-y-2">
                <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-white transition-colors">Owner Registration</Link></li>
                <li><Link to="/service-center/signup" className="hover:text-white transition-colors">Service Center Registration</Link></li>
                <li><Link to="/dashboard" className="hover:text-white transition-colors">Owner Dashboard</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                About AutoTrack
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                AutoTrack is an all-in-one vehicle care and service tracker designed to keep your car healthy, record verified service logs, and connect you with certified local mechanics.
              </p>
            </div>

          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
            <div>
              AutoTrack — Vehicle Care & Service Tracker. All rights reserved.
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login" className="hover:text-slate-400 transition-colors">Login</Link>
              <Link to="/register" className="hover:text-slate-400 transition-colors">Register</Link>
              <a href="#service-centers" className="hover:text-slate-400 transition-colors">Service Centers</a>
            </div>
          </div>

        </div>
      </footer>

      <BookingPromptModal 
        center={selectedCenterForBooking}
        isOpen={bookingModalOpen}
        onClose={() => {
          setBookingModalOpen(false);
          setSelectedCenterForBooking(null);
        }}
      />

      {directScheduleModalOpen && (
        <MaintenanceSchedulingModal
          initialBranchId={selectedCenterForBooking?.id || selectedCenterForBooking?.service_center_id || ''}
          initialServiceCenter={selectedCenterForBooking}
          onClose={() => {
            setDirectScheduleModalOpen(false);
            setSelectedCenterForBooking(null);
          }}
          onScheduled={(result) => {
            setDirectScheduleModalOpen(false);
            setSelectedCenterForBooking(null);
            setBookingSuccessNotice(
              result?.message || 'Maintenance appointment booked successfully! You can track it in your maintenance schedule.'
            );
          }}
        />
      )}

    </div>
  );
}
