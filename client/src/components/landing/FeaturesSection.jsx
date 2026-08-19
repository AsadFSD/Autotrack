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
      title: 'Vehicle & Ownership Tracking',
      description: 'Track vehicle records with unique 17-character VINs. Initiate digital ownership transfers to registered users or email recipients with full audit trails.',
      icon: Car,
      iconColor: 'text-blue-500 bg-blue-500/10',
      bullets: [
        'Immutable 17-character VIN verification',
        'Owner-initiated transfer with accept/reject flow',
        'Historical ownership logs and verification records'
      ],
      link: '/dashboard/vehicles',
      linkText: 'Explore Vehicles'
    },
    {
      id: 'service-records',
      title: 'Digital Service Records',
      description: 'Maintain detailed service histories across maintenance, repair, and inspection categories with odometer mileage tracking and costs in PKR.',
      icon: FileText,
      iconColor: 'text-emerald-500 bg-emerald-500/10',
      bullets: [
        'Categorized entries: Repair, Maintenance, Inspection',
        'Mileage & PKR cost logging with soft-delete preservation',
        'Technician and service center member assignments'
      ],
      link: '/dashboard/services',
      linkText: 'Explore Services'
    },
    {
      id: 'maintenance-scheduling',
      title: 'Maintenance Scheduling & Reminders',
      description: 'Set time- and mileage-based maintenance intervals. Service centers can accept, reject, or propose counter-offer slots when capacity is full.',
      icon: Calendar,
      iconColor: 'text-amber-500 bg-amber-500/10',
      bullets: [
        'Time and mileage interval calculation',
        'Service center acceptance and rescheduling workflow',
        'Interactive counter-offer alternative slots'
      ],
      link: '/dashboard/maintenance',
      linkText: 'Explore Schedules'
    },
    {
      id: 'real-time-governance',
      title: 'Real-Time Updates & Governance',
      description: 'Real-time WebSocket event broadcasting for transfer requests and service updates, alongside administrative oversight and audit logs.',
      icon: Activity,
      iconColor: 'text-purple-500 bg-purple-500/10',
      bullets: [
        'Real-time live dashboard counters via WebSocket',
        'In-app notification system with unread tracking',
        'Immutable administrative audit logs'
      ],
      link: '/dashboard/admin',
      linkText: 'Admin Overview'
    }
  ];

  return (
    <section id="features" className="py-14 bg-white border-b border-slate-200 scroll-mt-14">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold text-slate-700 bg-slate-100 border border-slate-200 mb-3">
            <Layers className="w-3.5 h-3.5 text-blue-600" />
            <span>System Capabilities</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
            Core Modules & Functional Architecture
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-2">
            AutoTrack integrates vehicle lifecycle management, service history recording, and scheduling workflows into a single system.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {coreModules.map((module) => {
            const Icon = module.icon;
            return (
              <div 
                key={module.id}
                className="bg-slate-50 border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`w-10 h-10 rounded-lg ${module.iconColor} flex items-center justify-center mb-4`}>
                    <Icon className="w-5 h-5" />
                  </div>

                  <h3 className="text-sm font-bold text-slate-900 mb-2">
                    {module.title}
                  </h3>

                  <p className="text-xs text-slate-600 leading-relaxed mb-4">
                    {module.description}
                  </p>

                  <div className="space-y-2 border-t border-slate-200/80 pt-3 mb-6">
                    {module.bullets.map((b, idx) => (
                      <div key={idx} className="flex items-start gap-2 text-xs text-slate-600">
                        <CheckCircle2 className="w-3.5 h-3.5 text-blue-600 shrink-0 mt-0.5" />
                        <span>{b}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <Link
                  to={module.link}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700 transition-colors pt-2"
                >
                  <span>{module.linkText}</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>
            );
          })}
        </div>

      </div>
    </section>
  );
}
