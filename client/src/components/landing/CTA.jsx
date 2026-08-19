import React, { useState } from 'react';
import { Calendar, ArrowRight, CheckCircle2, PhoneCall, ShieldCheck, Mail } from 'lucide-react';

export default function CTA({ onOpenBooking = () => {} }) {
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = (e) => {
    e.preventDefault();
    if (email) {
      setSubscribed(true);
      setTimeout(() => setSubscribed(false), 4000);
      setEmail('');
    }
  };

  return (
    <section className="py-12 md:py-16 relative overflow-hidden">
      
      {/* Gradient Card Container */}
      <div className="app-root">
        
        <div className="relative rounded-3xl p-8 md:p-12 lg:p-16 cta-gradient text-white shadow-2xl overflow-hidden border border-white/40">
          
          {/* Background Subtle Shapes */}
          <div className="absolute top-0 right-0 w-96 h-96 bg-cyan-400/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-blue-400/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl mx-auto text-center space-y-6">
            
            <span className="inline-flex items-center gap-1.5 bg-white/10 backdrop-blur-md border border-white/20 px-3.5 py-1.5 rounded-full text-xs font-bold text-cyan-200">
              <ShieldCheck className="w-4 h-4 text-cyan-300" />
              Transparent Rates & Instant Slot Reservation
            </span>

            <h2 className="Text-3xl sm:text-4xl md:text-5xl font-black tracking-tight text-white leading-tight">
              Ready to Book Service in Karachi, Lahore, or Islamabad?
            </h2>

            <p className="text-base sm:text-lg text-blue-100 max-w-2xl mx-auto leading-relaxed">
              Schedule your next car maintenance appointment with verified workshops and upfront PKR estimates.
            </p>

            {/* Primary Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
              <button
                onClick={() => onOpenBooking()}
                className="w-full sm:w-auto px-8 py-4 bg-white text-blue-900 hover:bg-slate-100 font-extrabold text-base rounded-2xl shadow-xl hover:shadow-2xl transition-all flex items-center gap-2 justify-center cursor-pointer transform active:scale-95"
              >
                <Calendar className="w-5 h-5 text-blue-600" />
                Book Service Now
                <ArrowRight className="w-5 h-5 text-blue-600" />
              </button>
            </div>

            {/* Newsletter Field */}
            <div className="pt-8 border-t border-white/10 max-w-md mx-auto">
              <p className="text-xs text-blue-200 mb-2 font-medium">
                Want maintenance updates & seasonal service discounts?
              </p>
              
              {subscribed ? (
                <div className="bg-emerald-500/20 text-emerald-200 border border-emerald-400/30 rounded-xl p-3 text-xs font-semibold flex items-center justify-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                  Subscribed! You will receive maintenance tips & special offers.
                </div>
              ) : (
                <form onSubmit={handleSubscribe} className="flex gap-2">
                  <input
                    type="email"
                    required
                    placeholder="Enter your email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-white/10 border border-white/20 rounded-xl px-4 py-2.5 text-xs text-white placeholder-blue-200/60 focus:outline-none focus:ring-2 focus:ring-cyan-300"
                  />
                  <button
                    type="submit"
                    className="bg-cyan-400 hover:bg-cyan-300 text-slate-900 font-bold px-4 py-2.5 rounded-xl text-xs whitespace-nowrap cursor-pointer transition-colors"
                  >
                    Subscribe
                  </button>
                </form>
              )}
            </div>

          </div>

        </div>

      </div>
    </section>
  );
}
