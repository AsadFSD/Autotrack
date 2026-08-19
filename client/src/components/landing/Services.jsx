import React, { useState } from 'react';
import { 
  Droplets, 
  Disc, 
  Zap, 
  Wind, 
  ShieldCheck, 
  Sparkles,
  Building2,
  Clock,
  ArrowRight,
  CheckCircle2,
  DollarSign
} from 'lucide-react';

export default function Services({ onOpenBooking, onSelectService }) {
  const [activeCategory, setActiveCategory] = useState('all');

  const services = [
    {
      id: 'oil-change',
      category: 'periodic',
      icon: Droplets,
      iconColor: 'text-amber-500 bg-amber-50',
      badge: 'Most Popular',
      badgeColor: 'bg-amber-100 text-amber-800',
      title: 'Synthetic Oil Change & Filter',
      description: 'Genuine Shell/Total synthetic engine oil replacement with OEM oil filter, air filter check, and fluid top-up.',
      duration: '30 Mins',
      startingPrice: 'Rs. 3,499',
      garagesCount: 'Multiple',
      features: [
        'Shell Helix / Total Quartz Synthetic Oil',
        'OEM Genuine Oil Filter Replacement',
        'Coolant & Brake Fluid Top-up'
      ]
    },
    {
      id: 'tire-services',
      category: 'tires',
      icon: Disc,
      iconColor: 'text-blue-500 bg-blue-50',
      badge: 'Essential',
      badgeColor: 'bg-blue-100 text-blue-800',
      title: 'Computerized Alignment & Balancing',
      description: 'Precision 3D laser wheel alignment, wheel balancing, tire rotation, and suspension bushing inspection.',
      duration: '35 Mins',
      startingPrice: 'Rs. 2,999',
      garagesCount: 'Multiple',
      features: [
        '4-Wheel computerized balance',
        'Laser camera alignment check',
        'Suspension & tie-rod check'
      ]
    },
    {
      id: 'battery-replacement',
      category: 'electrical',
      icon: Zap,
      iconColor: 'text-purple-500 bg-purple-50',
      badge: 'Express Service',
      badgeColor: 'bg-purple-100 text-purple-800',
      title: 'Maintenance-Free Battery Replacement',
      description: 'Free battery load test, AGM/Dry battery installation (AGS/Exide/Hankook), terminal cleaning & alternator check.',
      duration: '20 Mins',
      startingPrice: 'Rs. 13,500',
      garagesCount: 'Multiple',
      features: [
        'AGS / Phoenix / Hankook Dry Battery',
        'Terminal anti-corrosion spray',
        '1-Year official brand warranty'
      ]
    },
    {
      id: 'brake-service',
      category: 'brakes',
      icon: ShieldCheck,
      iconColor: 'text-red-500 bg-red-50',
      badge: 'Safety First',
      badgeColor: 'bg-red-100 text-red-800',
      title: 'Brake Service & OEM Pad Replacement',
      description: 'Front or rear brake pad replacement with OEM/MK Kashiyama pads, disc rotor resurfacing check & caliper greasing.',
      duration: '45 Mins',
      startingPrice: 'Rs. 4,999',
      garagesCount: 'Multiple',
      features: [
        'OEM Ceramic/Low-metallic pads',
        'Brake disc rotor thickness check',
        'Handbrake & brake oil pressure check'
      ]
    },
    {
      id: 'ac-service',
      category: 'electrical',
      icon: Wind,
      iconColor: 'text-cyan-500 bg-cyan-50',
      badge: 'Seasonal Refresh',
      badgeColor: 'bg-cyan-100 text-cyan-800',
      title: 'Car AC Gas Refill & Service',
      description: 'R134a AC refrigerant vacuum recharge, compressor pressure test, cabin air filter replacement, and leak detection.',
      duration: '40 Mins',
      startingPrice: 'Rs. 6,999',
      garagesCount: 'Multiple',
      features: [
        'Full R134a refrigerant gas refill',
        'New cabin AC filter installation',
        'Cooling coil & blower cleaning'
      ]
    },
    {
      id: 'general-maintenance',
      category: 'periodic',
      icon: Sparkles,
      iconColor: 'text-emerald-500 bg-emerald-50',
      badge: 'Full Inspection',
      badgeColor: 'bg-emerald-100 text-emerald-800',
      title: 'Complete 50-Point Bumper Inspection',
      description: 'Comprehensive inspection covering engine compression, suspension, transmission, brakes, electricals, and test drive.',
      duration: '60 Mins',
      startingPrice: 'Rs. 4,499',
      garagesCount: 'Multiple',
      features: [
        '50-Point digital WhatsApp report',
        'OBD-II error scanner diagnostics',
        'Road test by senior Pak-trained tech'
      ]
    }
  ];

  const filteredServices = activeCategory === 'all' 
    ? services 
    : services.filter(s => s.category === activeCategory);

  return (
    <section id="services" className="py-16 md:py-24 bg-slate-50 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-12 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50/80 border border-blue-200">
              <Sparkles className="w-3.5 h-3.5 text-blue-600" />
              Transparent Maintenance Directory
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Featured Vehicle Services
            </h2>
            <p className="text-base sm:text-lg text-slate-600">
              Select from our most popular maintenance packages. Every service includes upfront pricing and certified mechanics.
            </p>
          </div>

          {/* Category Filters */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-10">
            {[
              { id: 'all', label: 'All Services' },
              { id: 'periodic', label: 'Periodic Maintenance' },
              { id: 'brakes', label: 'Brakes & Tires' },
              { id: 'electrical', label: 'Electrical & AC' },
            ].map(cat => (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                className={`px-4 py-2 rounded-full text-xs md:text-sm font-semibold transition-all cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Services Cards Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredServices.map(service => {
              const Icon = service.icon;
              return (
                <div
                  key={service.id}
                  className="bg-white rounded-2xl p-6 border border-slate-200/90 shadow-sm hover:shadow-xl hover:border-blue-200 transition-all duration-300 flex flex-col justify-between group"
                >
                  <div>
                    {/* Top Badge & Icon */}
                    <div className="flex items-center justify-between mb-4">
                      <div className={`w-12 h-12 rounded-xl ${service.iconColor} flex items-center justify-center font-bold`}>
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${service.badgeColor}`}>
                        {service.badge}
                      </span>
                    </div>

                    {/* Title & Description */}
                    <h3 className="text-lg font-bold text-slate-900 group-hover:text-blue-600 transition-colors mb-2">
                      {service.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-4">
                      {service.description}
                    </p>

                    {/* Features Bullet List */}
                    <div className="space-y-1.5 mb-5 pt-2 border-t border-slate-100">
                      {service.features.map((feat, i) => (
                        <div key={i} className="flex items-center gap-2 text-xs text-slate-600">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          <span>{feat}</span>
                        </div>
                      ))}
                    </div>

                  </div>

                  {/* Footer Meta & Action */}
                  <div className="pt-4 border-t border-slate-100 space-y-3">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {service.duration}
                      </span>
                      <span className="flex items-center gap-1">
                        <Building2 className="w-3.5 h-3.5 text-slate-400" />
                        {service.garagesCount} Locations
                      </span>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <div>
                        <span className="text-xs font-semibold uppercase text-slate-400 block">Starting At</span>
                        <span className="text-xl font-black text-slate-900">{service.startingPrice}</span>
                      </div>

                      <button
                        onClick={() => {
                          if (onSelectService) onSelectService(service);
                          onOpenBooking();
                        }}
                        className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs hover:shadow-md transition-all flex items-center gap-1 cursor-pointer"
                      >
                        <span>Book Now</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                  </div>

                </div>
            );})}
          </div>

      </div>
    </section>
  );
}
