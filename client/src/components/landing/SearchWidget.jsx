import React, { useState } from 'react';
import { 
  Car, 
  Wrench, 
  MapPin, 
  Search, 
  ShieldCheck, 
  Clock, 
  CheckCircle2, 
  Building2, 
  Home,
  Sparkles,
  ArrowRight
} from 'lucide-react';

export default function SearchWidget({ onSearch }) {
  const [serviceMode, setServiceMode] = useState('center'); // 'center' or 'doorstep'
  const [vehicle, setVehicle] = useState('Suzuki Alto VXL (660cc)');
  const [serviceType, setServiceType] = useState('Periodic Synthetic Oil Service');
  const [location, setLocation] = useState('Lahore (Gulberg / DHA / Johar Town)');

  const vehicleCategories = [
    {
      brand: 'Suzuki (Pak Suzuki)',
      models: [
        'Suzuki Alto VXR / VXL (660cc)',
        'Suzuki Cultus VXL / AGS (1000cc)',
        'Suzuki Wagon R VXL (1000cc)',
        'Suzuki Swift GLX CVT (1200cc)',
        'Suzuki Every / Bolan',
        'Suzuki Mehran VX / VXR'
      ]
    },
    {
      brand: 'Toyota (Indus Motor)',
      models: [
        'Toyota Corolla Altis 1.6 / Grande 1.8',
        'Toyota Yaris ATIV X 1.3 / 1.5',
        'Toyota Fortuner Sigma4 / Legender',
        'Toyota Hilux Revo V / Rocco',
        'Toyota Vitz / Passo (Imported 1.0L)'
      ]
    },
    {
      brand: 'Honda (Atlas Cars)',
      models: [
        'Honda Civic Oriel / RS Turbo (1.5L)',
        'Honda City 1.2 / 1.5 Aspire',
        'Honda BR-V i-VTEC (7-Seater)',
        'Honda Vezel / HR-V Hybrid'
      ]
    },
    {
      brand: 'Kia & Hyundai (Lucky / Nishat)',
      models: [
        'Kia Sportage FWD / AWD',
        'Kia Picanto AT / MT',
        'Kia Stonic EX / EX+',
        'Hyundai Tucson FWD / AWD',
        'Hyundai Elantra 1.6 / 2.0',
        'Hyundai Sonata 2.0 / 2.5'
      ]
    },
    {
      brand: 'Changan & Haval & MG',
      models: [
        'Changan Alsvin 1.3 / 1.5 DCT',
        'Changan Karvaan 1.0L MPV',
        'Changan Oshan X7 FutureSense',
        'Haval H6 1.5 Turbo / HEV',
        'Haval Jolion 1.5T',
        'MG HS 1.5T / Essential'
      ]
    }
  ];

  const serviceOptions = [
    'Periodic Synthetic Oil Service (Rs. 3,499+)',
    'Brake Pad Inspection & Replacement (Rs. 4,999+)',
    'Car AC Gas Refill & Leak Inspection (Rs. 6,999+)',
    'Maintenance Battery Diagnostic & Swap (Rs. 13,500+)',
    'Computerized OBD-II Diagnostic Scan (Rs. 1,999)',
    'Wheel Balancing, Alignment & Suspension Check (Rs. 2,999)',
    'Complete 50-Point Bumper-to-Bumper Inspection (Rs. 4,499)'
  ];

  const cityOptions = [
    'Lahore (Gulberg / DHA / Johar Town / Model Town)',
    'Karachi (Clifton / DHA / Gulshan-e-Iqbal / PECHS)',
    'Islamabad (F-7 / Blue Area / G-11 / DHA 2)',
    'Rawalpindi (Saddar / Bahria Town / Satellite Town)',
    'Peshawar (Saddar / Hayatabad)',
    'Multan (Cantt / Bosan Road)',
    'Faisalabad (People\'s Colony / Kohinoor)',
    'Gujranwala & Sialkot Hubs'
  ];

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearch({
      mode: serviceMode,
      vehicle,
      serviceType,
      location
    });
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl shadow-blue-950/10 md:border md:border-slate-200/80 p-4 md:p-6 relative z-20">
      
      {/* Service Mode Tabs (At Center vs Doorstep) */}
      <div className="flex flex-col sm:flex-row items-center gap-3 mb-5 border-b border-slate-100 pb-4">
        <button
          type="button"
          onClick={() => setServiceMode('center')}
          className={`w-full sm:w-auto flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition-all cursor-pointer ${
            serviceMode === 'center'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <Building2 className="w-4 h-4" />
          At Verified Service Center
        </button>

        <button
          type="button"
          onClick={() => setServiceMode('doorstep')}
          className={`w-full sm:w-auto flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs md:text-sm font-semibold transition-all cursor-pointer ${
            serviceMode === 'doorstep'
              ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          <Home className="w-4 h-4" />
          Doorstep Mechanic Pickup
          <span className="bg-cyan-100 text-cyan-800 text-xs font-bold px-2 py-0.5 rounded-full uppercase ml-1">
            Free Pickup
          </span>
        </button>
      </div>

      {/* Search Controls Form */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-4">
        
        {/* Vehicle Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Car className="w-3.5 h-3.5 text-blue-600" />
            Select Your Vehicle
          </label>
          
          <div className="relative">
            <select
              value={vehicle}
              onChange={(e) => setVehicle(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none cursor-pointer"
            >
              {vehicleCategories.map((group) => (
                <optgroup key={group.brand} label={group.brand} className="font-bold text-slate-900 bg-slate-100">
                  {group.models.map((m) => (
                    <option key={m} value={m} className="font-normal text-slate-800 bg-white">
                      {m}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 text-xs">
              ▼
            </div>
          </div>
        </div>

        {/* Service Type Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <Wrench className="w-3.5 h-3.5 text-cyan-600" />
            Service Required
          </label>
          <div className="relative">
            <select
              value={serviceType}
              onChange={(e) => setServiceType(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none cursor-pointer"
            >
              {serviceOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              ▼
            </div>
          </div>
        </div>

        {/* Location Selection */}
        <div className="space-y-1.5">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-purple-600" />
            City or Postal Code
          </label>
          <div className="relative">
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-3 text-sm font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all appearance-none cursor-pointer"
            >
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <div className="absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
              ▼
            </div>
          </div>
        </div>

        {/* Action Button */}
        <div className="md:col-span-3 pt-2">
          <button
            type="submit"
            className="w-full bg-gradient-to-r from-blue-600 via-blue-700 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-bold py-3.5 px-6 rounded-xl shadow-lg shadow-blue-600/25 hover:shadow-xl hover:shadow-blue-600/35 transition-all flex items-center justify-center gap-2 text-base cursor-pointer transform active:scale-95"
          >
            <Search className="w-5 h-5" />
            <span>Find Certified Service Centers</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </div>
      </form>

        {/* Feature Micro-Badges under Widget */}
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between text-xs text-slate-500 gap-2">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
            Transparent PKR Estimates
          </span>
          <span className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-blue-500" />
            Instant Booking Confirmation
          </span>
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-cyan-500" />
            Verified Mechanics & OEM Specs
          </span>
        </div>

      </div>
  );
}
