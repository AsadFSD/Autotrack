import React from 'react';
import { 
  Wrench, 
  MapPin, 
  Phone, 
  Mail, 
  ShieldCheck, 
  Globe, 
  Share2, 
  MessageCircle, 
  Users 
} from 'lucide-react';

export default function Footer({ onOpenBooking, onOpenAuth }) {
  return (
    <footer className="bg-white/80 backdrop-blur-md text-slate-600 text-sm pt-12 pb-8 border-t border-white/40 relative z-10">
      <div className="app-root">
        
          {/* Main 4-Column Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-8 border-b border-slate-200/60">
            
              {/* Col 1: Brand & Bio */}
              <div className="lg:col-span-2 space-y-4">
                <a href="#hero" className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-cyan-500 flex items-center justify-center text-white font-bold shadow-md shadow-blue-500/20">
                    <Wrench className="w-5 h-5" />
                  </div>
                  <div>
                    <span className="text-xl font-bold tracking-tight text-slate-900">Auto</span>
                    <span className="text-xl font-extrabold tracking-tight text-blue-600">Track</span>
                  </div>
                </a>

                <p className="text-slate-400 text-xs sm:text-sm leading-relaxed max-w-sm">
                  The premier AutoTrack fleet and maintenance platform. Connecting vehicle owners with certified workshops, transparent pricing, and fast slot scheduling.
                </p>

                <div className="flex items-center gap-3 pt-2">
                  <a href="#social" className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-blue-600 hover:text-white flex items-center justify-center transition-colors">
                    <Globe className="w-4 h-4" />
                  </a>
                  <a href="#share" className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-cyan-500 hover:text-white flex items-center justify-center transition-colors">
                    <Share2 className="w-4 h-4" />
                  </a>
                  <a href="#message" className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-pink-600 hover:text-white flex items-center justify-center transition-colors">
                    <MessageCircle className="w-4 h-4" />
                  </a>
                  <a href="#team" className="w-8 h-8 rounded-lg bg-slate-900 hover:bg-blue-700 hover:text-white flex items-center justify-center transition-colors">
                    <Users className="w-4 h-4" />
                  </a>
                </div>
              </div>

              {/* Col 2: Services Links */}
              <div className="space-y-3">
                <h4 className="text-white font-bold text-sm tracking-wide uppercase">Popular Services</h4>
                <ul className="space-y-2 text-xs">
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">Full Synthetic Oil Change</a></li>
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">Brake Pads & Rotor Care</a></li>
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">Battery Load Diagnostic</a></li>
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">Computerized Tire Alignment</a></li>
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">AC Refrigerant Recharge</a></li>
                  <li><a href="#services" className="hover:text-blue-400 transition-colors">Bumper 50-Point Inspection</a></li>
                </ul>
              </div>

              {/* Col 3: Quick Navigation */}
              <div className="space-y-3">
                <h4 className="text-white font-bold text-sm tracking-wide uppercase">Company & Network</h4>
                <ul className="space-y-2 text-xs">
                  <li><a href="#how-it-works" className="hover:text-blue-400 transition-colors">How It Works</a></li>
                  <li><a href="#service-centers" className="hover:text-blue-400 transition-colors">Partner Garages Directory</a></li>
                  <li><a href="#estimator" className="hover:text-blue-400 transition-colors">Cost Estimator Tool</a></li>
                  <li><a href="#why-us" className="hover:text-blue-400 transition-colors">Why Choose AutoTrack</a></li>
                  <li><button onClick={() => onOpenAuth('partner')} className="hover:text-blue-400 transition-colors cursor-pointer">Register Workshop</button></li>
                  <li><button onClick={() => onOpenAuth('login')} className="hover:text-blue-400 transition-colors cursor-pointer">Driver Account Portal</button></li>
                </ul>
              </div>

              {/* Col 4: Contact & Hotline */}
              <div className="space-y-3">
                <h4 className="text-slate-900 font-bold text-sm tracking-wide uppercase">Support & Contact (Pakistan)</h4>
                <div className="space-y-2.5 text-xs text-slate-600">
                  <p className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-blue-600 shrink-0" />
                    <span>021-111-AUTOTRACK</span>
                  </p>
                  <p className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-cyan-600 shrink-0" />
                    <span>support@autotrack.pk</span>
                  </p>
                  <p className="flex items-start gap-2">
                    <MapPin className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
                    <span>Main Boulevard, Gulberg III<br />Lahore, Punjab, Pakistan</span>
                  </p>
                </div>
              </div>

          </div>

          {/* Bottom Legal Bar */}
          <div className="pt-8 flex flex-col md:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <p>© {new Date().getFullYear()} AutoTrack Technologies Inc. All rights reserved.</p>

            <div className="flex items-center gap-6">
              <a href="#privacy" className="hover:text-slate-400 transition-colors">Privacy Policy</a>
              <a href="#terms" className="hover:text-slate-400 transition-colors">Terms of Service</a>
              <a href="#cookies" className="hover:text-slate-400 transition-colors">Cookie Preferences</a>
              <a href="#security" className="hover:text-slate-400 transition-colors">Security Audit</a>
            </div>
          </div>

      </div>
    </footer>
  );
}
