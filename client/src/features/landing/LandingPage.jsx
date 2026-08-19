import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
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
  Lock, 
  HelpCircle, 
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

export default function LandingPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [userCoords, setUserCoords] = useState(null);
  const [detectedCity, setDetectedCity] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [selectedCenterForBooking, setSelectedCenterForBooking] = useState(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);

  // Geolocation detection handler
  const handleDetectLocation = useCallback(() => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser.');
      return;
    }
    setLocationLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        };
        setUserCoords(coords);
        setLocationLoading(false);
      },
      (err) => {
        console.warn('Geolocation error:', err.message);
        setLocationLoading(false);
      },
      { timeout: 10000, enableHighAccuracy: false }
    );
  }, []);

  // Try detecting location on mount automatically if permitted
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
    setBookingModalOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      
      {/* Global Navigation */}
      <Navbar />

      {/* Hero & Quick Search */}
      <HeroSection 
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onDetectLocation={handleDetectLocation}
        locationLoading={locationLoading}
        userCoords={userCoords}
        detectedCity={detectedCity}
      />

      {/* Dynamic Geolocation-Enabled Workshop Directory */}
      <WorkshopDirectory 
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        userCoords={userCoords}
        onDetectLocation={handleDetectLocation}
        locationLoading={locationLoading}
        onSelectCenterForBooking={handleSelectCenter}
      />

      {/* Core SRS Capabilities */}
      <FeaturesSection />

      {/* Workflows (Ownership Transfer & Maintenance Scheduling) */}
      <WorkflowSection />

      {/* Portals & Role Access */}
      <section id="portals" className="py-14 bg-slate-900 text-white border-b border-slate-800 scroll-mt-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 pb-4 border-b border-slate-800 gap-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-blue-400 bg-blue-950/80 border border-blue-800 mb-2">
                <Compass className="w-3.5 h-3.5" />
                <span>Role-Based Access</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                AutoTrack System Portals
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Access your designated interface based on your account role.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Link
                to="/register"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5"
              >
                <span>Register Account</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            
            {/* Owner Portal */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-6 flex flex-col justify-between hover:border-slate-600 transition-all">
              <div>
                <div className="w-10 h-10 rounded-lg bg-blue-500/20 text-blue-400 flex items-center justify-center mb-4">
                  <Car className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">
                  Vehicle Owner Portal
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  View your vehicles, track maintenance history, schedule service appointments, and initiate or receive ownership transfers.
                </p>
                <div className="space-y-1.5 text-xs text-slate-400 border-t border-slate-700/60 pt-3 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>Manage multiple registered vehicles</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>View upcoming maintenance reminders</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>Initiate digital vehicle transfers</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  to="/login"
                  className="py-2 px-3 text-center bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/dashboard"
                  className="py-2 px-3 text-center bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1"
                >
                  <span>Dashboard</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Service Center Portal */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-6 flex flex-col justify-between hover:border-slate-600 transition-all">
              <div>
                <div className="w-10 h-10 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center mb-4">
                  <Building2 className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">
                  Service Center Portal
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Log service records, respond to maintenance requests, propose counter-offer slots, and assign staff members to repairs.
                </p>
                <div className="space-y-1.5 text-xs text-slate-400 border-t border-slate-700/60 pt-3 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Create & update canonical service records</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Respond to incoming schedule requests</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Manage branch members and assignments</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-2">
                <Link
                  to="/service-center/signup"
                  className="py-2 px-3 text-center bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg transition-colors"
                >
                  Register Center
                </Link>
                <Link
                  to="/dashboard/service-centers"
                  className="py-2 px-3 text-center bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1"
                >
                  <span>Center Directory</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            </div>

            {/* Admin Console */}
            <div className="bg-slate-800/90 border border-slate-700 rounded-xl p-6 flex flex-col justify-between hover:border-slate-600 transition-all">
              <div>
                <div className="w-10 h-10 rounded-lg bg-purple-500/20 text-purple-400 flex items-center justify-center mb-4">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-base font-bold text-white mb-2">
                  Admin Console
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed mb-4">
                  Oversee system statistics, manage user roles, audit immutable logs, and govern service center operational statuses.
                </p>
                <div className="space-y-1.5 text-xs text-slate-400 border-t border-slate-700/60 pt-3 mb-6">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>System-wide analytics & stats</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>Service center status governance</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                    <span>Field-level immutable audit logs</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-2">
                <Link
                  to="/dashboard/admin"
                  className="py-2 px-3 text-center bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5"
                >
                  <Lock className="w-3.5 h-3.5 text-purple-400" />
                  <span>Admin Dashboard</span>
                </Link>
              </div>
            </div>

          </div>

        </div>
      </section>

      {/* Frequently Asked Questions */}
      <section id="faq" className="py-14 bg-white border-b border-slate-200 scroll-mt-14">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="text-center mb-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 mb-2">
              <HelpCircle className="w-3.5 h-3.5 text-blue-600" />
              <span>Questions & Answers</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              Common questions about vehicle records, ownership transfers, and maintenance scheduling.
            </p>
          </div>

          <div className="space-y-4">
            
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                How does vehicle ownership transfer work?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                A registered vehicle owner can initiate a transfer by supplying the recipient's email address and a transfer reason. The recipient receives a pending transfer notification in their dashboard, allowing them to review and either accept or reject the vehicle.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                How are service records logged?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Authorized service centers create canonical service records with service category (maintenance, repair, inspection), description, recorded odometer mileage, and cost in PKR. Each record is attributed to the creating facility and assigned staff.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                What is the maintenance counter-offer feature?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                When a service center cannot accommodate a customer's preferred appointment date or time slot due to capacity constraints, they can propose alternate dates. The owner can accept the suggested slot or propose another time directly within the system.
              </p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 sm:p-5">
              <h3 className="text-sm font-bold text-slate-900 mb-1.5">
                Can I register multiple vehicles under one account?
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Yes. Vehicle owners can add and manage multiple vehicles, view individual service histories, and set up independent maintenance reminder intervals for each car.
              </p>
            </div>

          </div>

        </div>
      </section>

      {/* Footer */}
      <footer className="bg-slate-900 text-slate-400 text-xs pt-12 pb-8 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-slate-800">
            
            {/* System Info */}
            <div className="space-y-3 md:col-span-1">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold">
                  <Wrench className="w-3.5 h-3.5" />
                </div>
                <span className="text-base font-bold text-white tracking-tight">AutoTrack</span>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Vehicle maintenance and service history management system for vehicle owners, service centers, and administrators.
              </p>
            </div>

            {/* Quick Links */}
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

            {/* Portals */}
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                Portals
              </h4>
              <ul className="space-y-2">
                <li><Link to="/login" className="hover:text-white transition-colors">Sign In</Link></li>
                <li><Link to="/register" className="hover:text-white transition-colors">Owner Registration</Link></li>
                <li><Link to="/service-center/signup" className="hover:text-white transition-colors">Service Center Registration</Link></li>
                <li><Link to="/dashboard" className="hover:text-white transition-colors">Owner Dashboard</Link></li>
                <li><Link to="/dashboard/admin" className="hover:text-white transition-colors">Admin Console</Link></li>
              </ul>
            </div>

            {/* System Standards */}
            <div>
              <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">
                System Standards
              </h4>
              <ul className="space-y-2 text-slate-400">
                <li className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>Currency: PKR (Pakistani Rupee)</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                  <span>VIN: 17-character validation</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-purple-400" />
                  <span>Real-time WebSocket events</span>
                </li>
                <li className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span>Role-Based Access Control</span>
                </li>
              </ul>
            </div>

          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
            <div>
              AutoTrack Vehicle Maintenance & Service History Management System. All rights reserved.
            </div>
            <div className="flex items-center gap-4">
              <Link to="/login" className="hover:text-slate-400 transition-colors">Login</Link>
              <Link to="/register" className="hover:text-slate-400 transition-colors">Register</Link>
              <a href="#service-centers" className="hover:text-slate-400 transition-colors">Service Centers</a>
            </div>
          </div>

        </div>
      </footer>

      {/* Booking / Sign-up Prompt Modal */}
      <BookingPromptModal 
        center={selectedCenterForBooking}
        isOpen={bookingModalOpen}
        onClose={() => {
          setBookingModalOpen(false);
          setSelectedCenterForBooking(null);
        }}
      />

    </div>
  );
}
