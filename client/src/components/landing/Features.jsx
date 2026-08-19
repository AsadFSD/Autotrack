import React from 'react';
import { 
  Zap, 
  Award, 
  DollarSign, 
  Headphones, 
  ShieldCheck, 
  Sparkles,
  ArrowRight
} from 'lucide-react';

export default function Features({ onOpenBooking }) {
  const features = [
    {
      id: 'speed',
      icon: Zap,
      iconBg: 'bg-blue-100 text-blue-600',
      hoverBorder: 'hover:border-blue-300',
      title: 'Fast & Instant Booking',
      description: 'Book verified automotive workshops in under 3 minutes. Instant SMS & email confirmation with real-time calendar syncing.',
      badge: 'Under 3 Mins'
    },
    {
      id: 'quality',
      icon: Award,
      iconBg: 'bg-cyan-100 text-cyan-600',
      hoverBorder: 'hover:border-cyan-300',
      title: 'ASE-Certified Technicians',
      description: 'Every mechanic and workshop on our platform undergoes rigorous background checks, credential audits, and quarterly quality reviews.',
      badge: 'Vetted & Verified'
    },
    {
      id: 'pricing',
      icon: DollarSign,
      iconBg: 'bg-purple-100 text-purple-600',
      hoverBorder: 'hover:border-purple-300',
      title: '100% Transparent Fixed Pricing',
      description: 'No hidden fees, no surprise add-ons, or inflated labor hours. Get a complete itemized upfront quote before service begins.',
      badge: 'Zero Surprise Fees'
    },
    {
      id: 'support',
      icon: Headphones,
      iconBg: 'bg-emerald-100 text-emerald-600',
      hoverBorder: 'hover:border-emerald-300',
      title: 'Digital Status & Reports',
      description: 'Receive itemized PKR quotes, diagnostic summaries, and appointment status notifications directly to your phone.',
      badge: 'Real-Time Updates'
    }
  ];

  return (
    <section id="features" className="py-16 md:py-24 bg-white relative">
      <div className="app-root">
        
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-100">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Key Platform Pillars
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Why Drivers Trust <span className="text-blue-600">AutoTrack</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600">
              We are redefining auto care by connecting vehicle owners with top-tier workshops through an intuitive, reliable, and transparent digital platform.
            </p>
          </div>

          {/* Feature Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.id}
                  className={`group bg-slate-50/70 hover:bg-white rounded-2xl p-6 border border-slate-200/90 ${feature.hoverBorder} transition-transform duration-300 ease-[cubic-bezier(0.4,0,0.2,1)] hover:-translate-y-1 hover:shadow-xl flex flex-col justify-between relative overflow-hidden`}
                >
                  <div>
                    {/* Icon & Badge Header */}
                    <div className="flex items-center justify-between mb-5">
                      <div className={`w-12 h-12 rounded-xl ${feature.iconBg} flex items-center justify-center font-bold shadow-xs group-hover:scale-110 transition-transform duration-300`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-xs font-bold text-slate-600 bg-white border border-slate-200 px-2.5 py-1 rounded-full shadow-2xs">
                        {feature.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">
                      {feature.title}
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed mb-4">
                      {feature.description}
                    </p>
                  </div>

                  {/* Card Action Link */}
                  <div className="pt-2 border-t border-slate-100 flex items-center text-xs font-semibold text-blue-600 group-hover:text-blue-700">
                    <span className="cursor-pointer" onClick={() => onOpenBooking()}>Book Now</span>
                    <ArrowRight className="w-3.5 h-3.5 ml-1 group-hover:translate-x-1 transition-transform" />
                  </div>

                </div>
              );
            })}
          </div>

      </div>
    </section>
  );
}
