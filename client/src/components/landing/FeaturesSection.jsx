import React from 'react';
import { 
  Car, 
  Wrench, 
  Calendar, 
  ArrowRightLeft, 
  Clock, 
  CheckCircle2, 
  ShieldCheck, 
  FileText, 
  Users,
  Activity,
  Layers,
  ArrowRight
} from 'lucide-react';
import { Link } from 'react-router-dom';

export default function FeaturesSection() {
  const coreModules = [
    {
      id: 'vehicle-lifecycle',
      title: 'Vehicle & Ownership History',
      description: 'Keep all your car details in one spot. Transfer ownership smoothly to another driver or buyer with full history preserved.',
      icon: Car,
      accentBorder: 'border-t-4 border-blue-500 hover:border-blue-400',
      iconColor: 'text-blue-600 bg-blue-50 shadow-xs',
      checkColor: 'text-blue-600',
      linkBg: 'text-blue-600 hover:text-blue-700',
      bullets: [
        'Organized vehicle records by VIN & license plate',
        'Easy ownership transfer with instant approval',
        'Permanent service history that stays with the car'
      ],
      link: '/dashboard/vehicles',
      linkText: 'Explore Vehicles'
    },
    {
      id: 'service-records',
      title: 'Digital Service Logbook',
      description: 'Never lose a repair receipt again. Keep verified digital logs of all routine services, inspections, and parts replacements.',
      icon: FileText,
      accentBorder: 'border-t-4 border-emerald-500 hover:border-emerald-400',
      iconColor: 'text-emerald-600 bg-emerald-50 shadow-xs',
      checkColor: 'text-emerald-600',
      linkBg: 'text-emerald-600 hover:text-emerald-700',
      bullets: [
        'Detailed logs for maintenance, repairs, & tune-ups',
        'Accurate odometer mileage & cost tracking',
        'Assigned technician names on every job'
      ],
      link: '/dashboard/services',
      linkText: 'Explore Services'
    },
    {
      id: 'maintenance-scheduling',
      title: 'Maintenance Reminders',
      description: 'Stay ahead of breakdowns with smart reminders for oil changes, brake checks, and seasonal tune-ups.',
      icon: Calendar,
      accentBorder: 'border-t-4 border-amber-500 hover:border-amber-400',
      iconColor: 'text-amber-600 bg-amber-50 shadow-xs',
      checkColor: 'text-amber-600',
      linkBg: 'text-amber-600 hover:text-amber-700',
      bullets: [
        'Automatic reminders by date & mileage',
        'Direct booking with certified local workshops',
        'Flexible scheduling with alternative time slots'
      ],
      link: '/dashboard/maintenance',
      linkText: 'Explore Schedules'
    },
    {
      id: 'real-time-governance',
      title: 'Real-Time Alerts & Updates',
      description: 'Get instant notifications for appointment confirmations, transfer updates, and important service milestones.',
      icon: Activity,
      accentBorder: 'border-t-4 border-purple-500 hover:border-purple-400',
      iconColor: 'text-purple-600 bg-purple-50 shadow-xs',
      checkColor: 'text-purple-600',
      linkBg: 'text-purple-600 hover:text-purple-700',
      bullets: [
        'Instant alerts for bookings and transfers',
        'Verified workshop directory with customer ratings',
        'Clear activity tracking for complete transparency'
      ],
      link: '/dashboard/notifications',
      linkText: 'View Updates'
    }
  ];

  return (
    <section id="features" className="py-16 bg-white border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-12 reveal-on-scroll">
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 mb-3 shadow-2xs">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>Key Features</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-black text-slate-900 tracking-tight">
            Everything You Need to <span className="text-blue-600">Care for Your Car</span>
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            AutoTrack brings vehicle records, verified service logs, and easy workshop booking together in one place.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {coreModules.map((module, index) => {
            const Icon = module.icon;
            const staggerClass = `stagger-${index + 1}`;
            return (
              <div 
                key={module.id}
                className={`bg-white border border-slate-200/90 rounded-2xl p-6 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between reveal-on-scroll ${staggerClass} ${module.accentBorder}`}
              >
                <div>
                  <div className={`w-12 h-12 rounded-xl ${module.iconColor} flex items-center justify-center mb-4`}>
                    <Icon className="w-6 h-6" />
                  </div>

                  <h3 className="text-base font-bold text-slate-900 mb-2">
                    {module.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {module.description}
                  </p>

                  <div className="space-y-2.5 border-t border-slate-100 pt-3.5 mb-6">
                    {module.bullets.map((b, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <CheckCircle2 className={`w-3.5 h-3.5 ${module.checkColor} shrink-0 mt-0.5`} />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to={module.link}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold ${module.linkBg} transition-all pt-2 group`}
                >
                  <span>{module.linkText}</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </Link>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
