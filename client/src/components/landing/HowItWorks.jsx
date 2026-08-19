import React, { useState } from 'react';
import { 
  Car, 
  Wrench, 
  CalendarCheck, 
  CheckCircle2, 
  Sparkles,
  ArrowRight,
  ShieldCheck,
  Smartphone,
  Clock,
  MapPin
} from 'lucide-react';

export default function HowItWorks({ onOpenBooking }) {
  const [activeStep, setActiveStep] = useState(0);

  const steps = [
    {
      number: '01',
      title: 'Select Vehicle',
      shortDesc: 'Enter Year, Make, Model & Mileage',
      icon: Car,
      color: 'from-blue-600 to-blue-700',
      detailTitle: 'Step 1: Specify Your Vehicle Details',
      detailText: 'Select your vehicle brand, model, and year to pull recommended maintenance schedules, oil specifications, and engine filter requirements.',
      highlights: [
        'Interactive vehicle model selection',
        'Exact OEM part compatibility',
        'Tailored factory maintenance schedule'
      ],
      previewBadge: 'Vehicle Selected: Suzuki Cultus VXL / Alto'
    },
    {
      number: '02',
      title: 'Choose Service',
      shortDesc: 'Pick transparent service packages',
      icon: Wrench,
      color: 'from-cyan-600 to-blue-600',
      detailTitle: 'Step 2: Pick Fixed PKR Maintenance',
      detailText: 'Choose from comprehensive multi-point inspection packages, synthetic oil & filter refreshes, brake system overhaul, or custom diagnostic requests with upfront pricing in Rupees.',
      highlights: [
        'Upfront fixed PKR price quote',
        'Itemized OEM parts & labor costs',
        'Custom repair requests accommodated'
      ],
      previewBadge: 'Package: Synthetic Oil + 50-Pt Check (Rs. 3,499)'
    },
    {
      number: '03',
      title: 'Confirm Booking',
      shortDesc: 'Select workshop or doorstep pickup',
      icon: CalendarCheck,
      color: 'from-purple-600 to-cyan-600',
      detailTitle: 'Step 3: Reserve Slot & Location',
      detailText: 'Pick a top-rated service center in Karachi, Lahore, or Islamabad, or request free doorstep vehicle pickup. Choose your preferred time slot with instant WhatsApp slot confirmation.',
      highlights: [
        'Instant SMS & WhatsApp slot confirmation',
        'Choose workshop drop-off or doorstep pickup',
        'Zero prepayment required to lock slot'
      ],
      previewBadge: 'Reserved: Today at 2:30 PM (Gulberg III, Lahore)'
    },
    {
      number: '04',
      title: 'Get Service & Drive',
      shortDesc: 'Real-time updates & digital report',
      icon: CheckCircle2,
      color: 'from-emerald-600 to-teal-600',
      detailTitle: 'Step 4: Live Updates & Service Completion',
      detailText: 'Track your vehicle status in real time. Receive digital inspection summaries, approve additional service items if needed, and receive your digital invoice.',
      highlights: [
        'Digital diagnostic & inspection report',
        '100% digital approval & receipt',
        'Quality service assurance & support'
      ],
      previewBadge: 'Status: Completed & Verified'
    }
  ];

  return (
    <section id="how-it-works" className="py-16 md:py-24 bg-slate-900 text-white relative overflow-hidden">
      
      {/* Background Glow */}
      <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-full max-w-7xl h-96 bg-blue-600/10 blur-3xl pointer-events-none rounded-full" />

      <div className="app-root relative z-10">
        
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950/80 border border-cyan-800/80">
              <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
              Seamless 4-Step Process
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              How <span className="bg-gradient-to-r from-blue-400 to-cyan-400 bg-clip-text text-transparent">AutoTrack</span> Works
            </h2>
            <p className="text-base sm:text-lg text-slate-400">
              Say goodbye to endless phone calls and mysterious garage bills. Get your vehicle serviced in four quick, transparent steps.
            </p>
          </div>

          {/* Step Cards Grid with Connecting Numbers */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-12">
            {steps.map((step, idx) => {
              const Icon = step.icon;
              const isActive = activeStep === idx;
              return (
                <button
                  key={step.number}
                  type="button"
                  onClick={() => setActiveStep(idx)}
                  className={`text-left p-5 rounded-2xl transition-all cursor-pointer border relative ${
                    isActive
                      ? 'bg-slate-800 border-blue-500 shadow-xl shadow-blue-500/10 ring-2 ring-blue-500/30'
                      : 'bg-slate-800/50 border-slate-700/60 hover:bg-slate-800/80 hover:border-slate-600'
                  }`}
                >
                  {/* Numbered Badge */}
                  <div className="flex items-center justify-between mb-4">
                    <span className={`text-2xl font-black bg-gradient-to-r ${step.color} bg-clip-text text-transparent`}>
                      {step.number}
                    </span>
                    <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${isActive ? 'bg-blue-600 text-white' : 'bg-slate-700 text-slate-300'}`}>
                      <Icon className="w-5 h-5" />
                    </div>
                  </div>

                  <h3 className="font-bold text-base text-white mb-1">{step.title}</h3>
                  <p className="text-xs text-slate-400 leading-normal">{step.shortDesc}</p>

                  {/* Step Indicator Dot */}
                  <div className={`mt-4 h-1 rounded-full transition-all ${isActive ? 'bg-gradient-to-r ' + step.color : 'bg-slate-700'}`} />
                </button>
              );
            })}
          </div>

          {/* Interactive Step Preview Panel */}
          <div className="bg-slate-800/90 rounded-3xl p-6 md:p-8 border border-slate-700 shadow-2xl">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
              
              {/* Left Detail Text */}
              <div className="lg:col-span-7 space-y-4">
                <div className="inline-flex items-center gap-2 bg-blue-500/20 text-blue-400 px-3 py-1 rounded-lg text-xs font-bold border border-blue-500/30">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{steps[activeStep].previewBadge}</span>
                </div>

                <h3 className="text-2xl font-extrabold text-white">
                  {steps[activeStep].detailTitle}
                </h3>

                <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                  {steps[activeStep].detailText}
                </p>

                {/* Highlights List */}
                <div className="space-y-2.5 pt-2">
                  {steps[activeStep].highlights.map((h, i) => (
                    <div key={i} className="flex items-center gap-2.5 text-sm text-slate-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>{h}</span>
                    </div>
                  ))}
                </div>

                <div className="pt-4">
                  <button
                    onClick={() => onOpenBooking()}
                    className="px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/30 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    Start {steps[activeStep].title} Now
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

              </div>

              {/* Right Step Graphic / UI Mock */}
              <div className="lg:col-span-5 bg-slate-900 rounded-2xl p-6 border border-slate-700 space-y-4">
                <div className="flex justify-between items-center text-xs text-slate-400 border-b border-slate-800 pb-3">
                  <span className="flex items-center gap-1 text-slate-300">
                    <Smartphone className="w-4 h-4 text-cyan-400" />
                    AutoTrack Digital App
                  </span>
                  <span className="text-emerald-400 font-semibold">Live Preview</span>
                </div>

                <div className="space-y-3">
                  <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                    <div className="flex justify-between text-xs text-slate-400 mb-1">
                      <span>Vehicle Registered</span>
                      <span className="text-blue-400 font-bold">2022 Toyota Corolla</span>
                    </div>
                    <div className="w-full bg-slate-700 h-2 rounded-full overflow-hidden">
                      <div className="bg-gradient-to-r from-blue-500 to-cyan-400 h-full w-3/4" />
                    </div>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        Estimated Duration
                      </span>
                      <strong className="text-white">30–45 Mins</strong>
                    </div>
                  </div>

                  <div className="bg-slate-800 rounded-xl p-3.5 border border-slate-700">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-purple-400" />
                        Assigned Garage
                      </span>
                      <strong className="text-white">AutoTrack Service Hub</strong>
                    </div>
                  </div>
                </div>

              </div>

            </div>
          </div>

      </div>
    </section>
  );
}
