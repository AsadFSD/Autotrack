import React, { useState } from 'react';
import { 
  Calculator, 
  Car, 
  Wrench, 
  DollarSign, 
  CheckCircle2, 
  AlertCircle, 
  Sparkles,
  ArrowRight,
  TrendingDown
} from 'lucide-react';

export default function CostEstimator({ onOpenBooking }) {
  const [vehicleCategory, setVehicleCategory] = useState('660cc');
  const [servicePackage, setServicePackage] = useState('oil');

  const vehicleTypes = [
    { id: '660cc', label: '660cc Hatchback (Alto/Vitz/Mira)', multiplier: 0.8 },
    { id: '1000cc', label: '1000cc Hatchback (Cultus/WagonR)', multiplier: 1.0 },
    { id: 'sedan', label: '1.3L-1.8L Sedan (Corolla/Civic/Yaris/City)', multiplier: 1.25 },
    { id: 'suv', label: 'Compact SUV (Sportage/Tucson/Alsvin/H6)', multiplier: 1.5 },
    { id: 'luxury', label: 'Luxury Crossover / 4x4 (Fortuner/Revo)', multiplier: 1.85 }
  ];

  const servicePrices = {
    oil: { name: 'Full Synthetic Oil & OEM Filter Refill', baseParts: 2800, baseLabor: 1200, dealerPrice: 7500 },
    brakes: { name: 'Brake Pad Replacement & Rotor Check', baseParts: 3800, baseLabor: 1500, dealerPrice: 9800 },
    battery: { name: 'Maintenance-Free Dry Battery Swap', baseParts: 12000, baseLabor: 1500, dealerPrice: 18500 },
    diagnostic: { name: 'Full 50-Point Bumper Diagnostic Report', baseParts: 1000, baseLabor: 2500, dealerPrice: 6500 },
    ac: { name: 'Car AC Gas Refill & Filter Refresh', baseParts: 4500, baseLabor: 2500, dealerPrice: 12500 }
  };

  const currentVehicle = vehicleTypes.find(v => v.id === vehicleCategory) || vehicleTypes[0];
  const currentService = servicePrices[servicePackage] || servicePrices['oil'];

  const partsCost = Math.round(currentService.baseParts * currentVehicle.multiplier);
  const laborCost = Math.round(currentService.baseLabor * currentVehicle.multiplier);
  const totalCost = partsCost + laborCost;
  const dealerEstimate = Math.round(currentService.dealerPrice * currentVehicle.multiplier);
  const savings = Math.max(0, dealerEstimate - totalCost);

  return (
    <section id="estimator" className="py-16 md:py-24 bg-slate-900 text-white relative overflow-hidden">
      <div className="app-root relative z-10">
        
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-cyan-400 bg-cyan-950 border border-cyan-800">
              <Calculator className="w-3.5 h-3.5 text-cyan-400" />
              Instant Transparency Tool
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
              Vehicle Maintenance Cost Estimator
            </h2>
            <p className="text-base sm:text-lg text-slate-400">
              Calculate exact upfront pricing before you step foot in a workshop. Compare our fixed rates against dealership averages.
            </p>
          </div>

          {/* Calculator Widget Box */}
          <div className="bg-slate-800 rounded-3xl p-6 md:p-8 border border-slate-700 shadow-2xl max-w-4xl mx-auto">
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 items-center">
              
              {/* Controls Left */}
              <div className="space-y-6">
                
                {/* Vehicle Type Picker */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    1. Select Vehicle Category
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {vehicleTypes.map((v) => (
                      <button
                        key={v.id}
                        onClick={() => setVehicleCategory(v.id)}
                        className={`px-3 py-2.5 rounded-xl text-xs font-semibold transition-all cursor-pointer text-left border ${
                          vehicleCategory === v.id
                            ? 'bg-blue-600 border-blue-400 text-white shadow-md'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Service Type Picker */}
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                    2. Select Required Service
                  </label>
                  <div className="space-y-2">
                    {[
                      { id: 'oil', name: 'Full Synthetic Oil & Filter' },
                      { id: 'brakes', name: 'Brake Pads & Rotor Inspection' },
                      { id: 'battery', name: 'Battery Diagnostics & Swap' },
                      { id: 'diagnostic', name: 'Full 50-Point Check & Code Scan' },
                      { id: 'ac', name: 'AC Recharge & System Refresh' }
                    ].map((s) => (
                      <button
                        key={s.id}
                        onClick={() => setServicePackage(s.id)}
                        className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer border flex items-center justify-between ${
                          servicePackage === s.id
                            ? 'bg-cyan-950 border-cyan-500 text-cyan-300'
                            : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        <span>{s.name}</span>
                        {servicePackage === s.id && <CheckCircle2 className="w-4 h-4 text-cyan-400" />}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Results Output Right */}
              <div className="bg-slate-900 rounded-2xl p-6 border border-slate-700 space-y-6 flex flex-col justify-between h-full">
                
                <div>
                  <div className="flex items-center justify-between pb-4 border-b border-slate-800">
                    <span className="text-xs font-bold uppercase text-slate-400">Selected Estimate</span>
                    <span className="text-xs font-bold text-emerald-400 bg-emerald-950 px-2.5 py-1 rounded-full border border-emerald-800 flex items-center gap-1">
                      <TrendingDown className="w-3.5 h-3.5" />
                      Save Rs. {savings.toLocaleString()} vs 3S Dealership
                    </span>
                  </div>

                  <div className="py-6 space-y-3">
                    <div className="flex justify-between text-sm text-slate-300">
                      <span>OEM Grade Parts & Oil</span>
                      <span className="font-semibold text-white">Rs. {partsCost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm text-slate-300">
                      <span>Certified Mechanic Labor</span>
                      <span className="font-semibold text-white">Rs. {laborCost.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm text-slate-400 pt-2 border-t border-slate-800">
                      <span>Authorized 3S Dealership Avg.</span>
                      <span className="line-through text-slate-500">Rs. {dealerEstimate.toLocaleString()}</span>
                    </div>
                  </div>

                  <div className="bg-slate-800/80 rounded-xl p-4 border border-slate-700 flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-cyan-400">Total Fixed PKR Price</span>
                      <div className="text-3xl font-black text-white">Rs. {totalCost.toLocaleString()}</div>
                    </div>
                    <span className="text-xs text-slate-400">Fixed Rate Guarantee</span>
                  </div>
                </div>

                <button
                  onClick={() => onOpenBooking()}
                  className="w-full bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-700 hover:to-cyan-600 text-white font-bold py-3.5 px-4 rounded-xl shadow-lg shadow-blue-600/30 transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <span>Lock In This Rs. {totalCost.toLocaleString()} Price</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

              </div>

            </div>

          </div>

      </div>
    </section>
  );
}
