import React from 'react';
import { 
  ShieldCheck, 
  Sparkles, 
  CheckCircle, 
  XCircle, 
  Award, 
  Clock, 
  Users, 
  Building2,
  ThumbsUp,
  DollarSign
} from 'lucide-react';

export default function WhyChooseUs({ onOpenBooking }) {
  const metrics = [
    {
      id: 'services',
      value: 'Fixed PKR',
      label: 'Upfront Pricing Quotes',
      icon: CheckCircle,
      color: 'text-blue-600 bg-blue-50'
    },
    {
      id: 'centers',
      value: 'Major Cities',
      label: 'Karachi, Lahore & Islamabad',
      icon: Building2,
      color: 'text-cyan-600 bg-cyan-50'
    },
    {
      id: 'satisfaction',
      value: 'Verified',
      label: 'Partner Workshops',
      icon: ThumbsUp,
      color: 'text-emerald-600 bg-emerald-50'
    },
    {
      id: 'savings',
      value: 'Instant',
      label: 'Online Slot Scheduling',
      icon: Clock,
      color: 'text-purple-600 bg-purple-50'
    }
  ];

  const comparisons = [
    {
      feature: 'Pricing Model',
      ola: 'Upfront Fixed PKR Estimates (No Hidden Add-Ons)',
      traditional: 'Vague Verbal Estimates & Surprise Line Items'
    },
    {
      feature: 'Mechanic Certification',
      ola: 'Verified & Background-Checked Technicians',
      traditional: 'Varying Skill Levels & Unverified Mechanics'
    },
    {
      feature: 'Service Assurance',
      ola: 'Itemized Diagnostic Checklist & Quality Recourse',
      traditional: 'Limited or No Written Service Guarantee'
    },
    {
      feature: 'Convenience',
      ola: 'Online Slot Booking & Optional Doorstep Pickup',
      traditional: 'Phone Call Delays, Long Lines & Drop-off Hassles'
    },
    {
      feature: 'Inspection Report',
      ola: 'Digital Report & Diagnostic Summary via WhatsApp',
      traditional: 'Verbal Claims Without Visual Proof'
    }
  ];

  return (
    <section id="why-us" className="py-16 md:py-24 relative">
      <div className="app-root">
        
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-blue-700 bg-white/70 backdrop-blur-md border border-white/80">
              <Award className="w-3.5 h-3.5 text-blue-600" />
              Unmatched Quality Standard
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Why Drivers Choose <span className="text-blue-600">AutoTrack</span>
            </h2>
            <p className="text-base sm:text-lg text-slate-600">
              We built AutoTrack to eliminate mechanics anxiety and bring transparent, reliable vehicle care within reach.
            </p>
          </div>

          {/* Live Metrics Grid */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6 mb-16">
            {metrics.map((m) => {
              const Icon = m.icon;
              return (
                <div
                  key={m.id}
                  className="bg-slate-50/80 rounded-2xl p-6 border border-slate-200/90 text-center hover:bg-white hover:border-blue-200 hover:shadow-lg transition-all"
                >
                  <div className={`w-12 h-12 rounded-xl ${m.color} flex items-center justify-center font-bold mx-auto mb-3`}>
                    <Icon className="w-6 h-6" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-black text-slate-900 mb-1">{m.value}</div>
                  <div className="text-xs sm:text-sm font-medium text-slate-600">{m.label}</div>
                </div>
              );
            })}
          </div>

          {/* Comparison Table */}
          <div className="bg-slate-50 rounded-3xl p-6 md:p-8 border border-slate-200/90 shadow-sm overflow-x-auto">
            <h3 className="text-xl font-bold text-slate-900 mb-6 text-center">
              AutoTrack vs. Traditional Auto Repair Shops
            </h3>

            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-bold text-slate-400 uppercase tracking-wider">
                  <th className="pb-4 pl-4 w-1/3">Key Feature</th>
                  <th className="pb-4 px-4 w-1/3 text-blue-600 font-extrabold text-sm flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-blue-600" />
                    AutoTrack Platform
                  </th>
                  <th className="pb-4 pr-4 w-1/3 text-slate-500">Traditional Garages</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {comparisons.map((item, idx) => (
                  <tr key={idx} className="hover:bg-blue-50/30 transition-colors">
                    <td className="py-4 pl-4 font-bold text-slate-800">{item.feature}</td>
                    <td className="py-4 px-4 font-semibold text-blue-900 bg-blue-50/50 rounded-lg">
                      <div className="flex items-center gap-2">
                        <CheckCircle className="w-4 h-4 text-emerald-500 shrink-0" />
                        <span>{item.ola}</span>
                      </div>
                    </td>
                    <td className="py-4 pr-4 text-slate-500">
                      <div className="flex items-center gap-2">
                        <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        <span>{item.traditional}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

      </div>
    </section>
  );
}
