import React, { useState } from 'react';
import { 
  X, 
  Car, 
  Wrench, 
  Calendar, 
  Clock, 
  MapPin, 
  CheckCircle2, 
  ShieldCheck, 
  User, 
  Phone, 
  Mail,
  ArrowRight,
  Sparkles,
  Download
} from 'lucide-react';

export default function BookingModal({ isOpen, onClose, selectedService: preselectedService }) {
  const [step, setStep] = useState(1);
  const [vehicle, setVehicle] = useState({ 
    make: 'Suzuki', 
    model: 'Alto VXL (660cc)', 
    year: '2023', 
    plate: 'LEB-23-4810',
    city: 'Lahore'
  });
  const [selectedService, setSelectedService] = useState(preselectedService?.title || 'Synthetic Oil Change & Filter (Rs. 3,499)');
  const [mode, setMode] = useState('center'); // 'center' or 'doorstep'
  const [location, setLocation] = useState('AutoTrack Flagship Hub - Gulberg III, Lahore');
  const [date, setDate] = useState('2026-08-12');
  const [timeSlot, setTimeSlot] = useState('10:30 AM');
  const [user, setUser] = useState({ name: 'Usman Chaudhry', phone: '0300-5550192', email: 'usman.c@example.pk' });
  const [bookingConfirmed, setBookingConfirmed] = useState(false);
  const [bookingId, setBookingId] = useState('');

  const pakMakes = [
    {
      make: 'Suzuki',
      models: ['Alto VXR/VXL (660cc)', 'Cultus VXL/AGS (1000cc)', 'Wagon R VXL (1000cc)', 'Swift GLX CVT (1200cc)', 'Every/Bolan', 'Mehran']
    },
    {
      make: 'Toyota',
      models: ['Corolla Altis 1.6 / Grande 1.8', 'Yaris ATIV X 1.3/1.5', 'Fortuner Sigma4', 'Hilux Revo', 'Vitz / Passo']
    },
    {
      make: 'Honda',
      models: ['Civic Oriel / RS Turbo', 'City 1.2 / 1.5 Aspire', 'BR-V i-VTEC', 'Vezel Hybrid']
    },
    {
      make: 'Kia & Hyundai',
      models: ['Kia Sportage AWD/FWD', 'Kia Picanto', 'Kia Stonic', 'Hyundai Tucson', 'Hyundai Elantra']
    },
    {
      make: 'Changan & Haval',
      models: ['Changan Alsvin 1.5 DCT', 'Changan Karvaan MPV', 'Changan Oshan X7', 'Haval H6 HEV']
    }
  ];

  if (!isOpen) return null;

  const handleConfirm = (e) => {
    e.preventDefault();
    const generatedId = 'PK-' + Math.floor(100000 + Math.random() * 900000);
    setBookingId(generatedId);
    setBookingConfirmed(true);
  };

  const handleReset = () => {
    setBookingConfirmed(false);
    setStep(1);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-sm animate-fadeIn">
      
      <div className="bg-white rounded-3xl max-w-2xl w-full shadow-2xl border border-slate-200 overflow-hidden relative max-h-[90vh] flex flex-col">
        
          {/* Modal Header */}
          <div className="p-6 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-lg text-white">Instant Service Booking</h3>
                <p className="text-xs text-slate-400">AutoTrack Verified Network</p>
              </div>
            </div>

            <button
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Modal Content */}
          <div className="p-6 overflow-y-auto space-y-6 flex-1">
            
            {bookingConfirmed ? (
              /* Confirmation Receipt View */
              <div className="text-center space-y-6 py-4 animate-fadeIn">
                <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto shadow-inner">
                  <CheckCircle2 className="w-10 h-10" />
                </div>

                <div>
                  <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full uppercase">
                    Booking Confirmed
                  </span>
                  <h3 className="text-2xl font-black text-slate-900 mt-2">
                    Appointment Reference #{bookingId}
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">
                    We have sent an SMS & email confirmation to {user.email}
                  </p>
                </div>

                <div className="bg-slate-50 rounded-2xl p-5 border border-slate-200 text-left space-y-3 text-xs text-slate-700">
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-500">Vehicle:</span>
                    <strong className="text-slate-900">{vehicle.year} {vehicle.make} {vehicle.model} ({vehicle.plate})</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-500">Service:</span>
                    <strong className="text-blue-600 font-bold">{selectedService}</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-500">Service Mode:</span>
                    <strong className="text-slate-900">{mode === 'center' ? 'In-Shop Appointment' : 'Doorstep Pickup'}</strong>
                  </div>
                  <div className="flex justify-between border-b border-slate-200 pb-2">
                    <span className="text-slate-500">Location:</span>
                    <strong className="text-slate-900">{location}</strong>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Scheduled Time:</span>
                    <strong className="text-emerald-600 font-bold">{date} at {timeSlot}</strong>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button
                    onClick={handleReset}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl cursor-pointer shadow-md"
                  >
                    Done
                  </button>
                </div>
              </div>
            ) : (
              /* Multi-step Form */
              <form onSubmit={handleConfirm} className="space-y-6">
                
                {/* Step 1: Vehicle & Service */}
                <div className="space-y-4">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Car className="w-4 h-4 text-blue-600" />
                      Step 1: Select Vehicle & Package
                    </span>
                    <span className="text-xs text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                      Pakistani Models Supported
                    </span>
                  </h4>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Brand/Make</label>
                      <select
                        value={vehicle.make}
                        onChange={(e) => setVehicle({ ...vehicle, make: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium"
                      >
                        <option value="Suzuki">Suzuki</option>
                        <option value="Toyota">Toyota</option>
                        <option value="Honda">Honda</option>
                        <option value="Kia">Kia</option>
                        <option value="Hyundai">Hyundai</option>
                        <option value="Changan">Changan</option>
                        <option value="Haval">Haval</option>
                        <option value="MG">MG</option>
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Model & Engine</label>
                      <select
                        value={vehicle.model}
                        onChange={(e) => setVehicle({ ...vehicle, model: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium"
                      >
                        {vehicle.make === 'Suzuki' && (
                          <>
                            <option value="Alto VXL (660cc)">Alto VXL (660cc)</option>
                            <option value="Cultus VXL/AGS (1000cc)">Cultus VXL/AGS (1000cc)</option>
                            <option value="Wagon R VXL (1000cc)">Wagon R VXL (1000cc)</option>
                            <option value="Swift GLX CVT (1200cc)">Swift GLX CVT (1200cc)</option>
                          </>
                        )}
                        {vehicle.make === 'Toyota' && (
                          <>
                            <option value="Corolla Altis / Grande">Corolla Altis / Grande</option>
                            <option value="Yaris ATIV X 1.3/1.5">Yaris ATIV X 1.3/1.5</option>
                            <option value="Fortuner Sigma4">Fortuner Sigma4</option>
                            <option value="Hilux Revo">Hilux Revo</option>
                          </>
                        )}
                        {vehicle.make === 'Honda' && (
                          <>
                            <option value="Civic Oriel / RS">Civic Oriel / RS</option>
                            <option value="City 1.2 / 1.5 Aspire">City 1.2 / 1.5 Aspire</option>
                            <option value="BR-V i-VTEC">BR-V i-VTEC</option>
                          </>
                        )}
                        {vehicle.make !== 'Suzuki' && vehicle.make !== 'Toyota' && vehicle.make !== 'Honda' && (
                          <>
                            <option value="Standard Engine Variant">Standard Engine Variant</option>
                            <option value="Top Trim Full Option">Top Trim Full Option</option>
                          </>
                        )}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Model Year</label>
                      <select
                        value={vehicle.year}
                        onChange={(e) => setVehicle({ ...vehicle, year: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium"
                      >
                        {['2026', '2025', '2024', '2023', '2022', '2021', '2020', '2019', '2018', '2015', '2010'].map(y => (
                          <option key={y} value={y}>{y}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Reg Number</label>
                      <input
                        type="text"
                        placeholder="LEB-22-1234"
                        value={vehicle.plate}
                        onChange={(e) => setVehicle({ ...vehicle, plate: e.target.value.toUpperCase() })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-medium uppercase"
                      />
                    </div>
                  </div>

                  <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Select Required Service</label>
                    <select
                      value={selectedService}
                      onChange={(e) => setSelectedService(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-medium"
                    >
                      <option value="Synthetic Oil Change & Filter (Rs. 3,499)">Synthetic Engine Oil & OEM Filter Refill (Rs. 3,499)</option>
                      <option value="Computerized Wheel Alignment & Balance (Rs. 2,999)">Computerized 3D Alignment & Wheel Balancing (Rs. 2,999)</option>
                      <option value="Brake Service & Pad Replacement (Rs. 4,999)">Brake Service & OEM Pad Replacement (Rs. 4,999)</option>
                      <option value="Maintenance-Free Battery Swap (Rs. 13,500)">Maintenance-Free Dry Battery Swap (Rs. 13,500)</option>
                      <option value="Car AC Gas Refill & Service (Rs. 6,999)">Car AC Refrigerant Gas Refill & Service (Rs. 6,999)</option>
                      <option value="Complete 50-Point Bumper Inspection (Rs. 4,499)">Complete 50-Point Inspection & Code Scan (Rs. 4,499)</option>
                    </select>
                  </div>
                </div>

                {/* Step 2: Date, Time & Mode */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-cyan-600" />
                    Step 2: Date, Time Slot & Workshop
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Preferred Date</label>
                      <input
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Time Slot</label>
                      <select
                        value={timeSlot}
                        onChange={(e) => setTimeSlot(e.target.value)}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium"
                      >
                        <option value="09:00 AM">09:00 AM</option>
                        <option value="10:30 AM">10:30 AM</option>
                        <option value="01:15 PM">01:15 PM</option>
                        <option value="03:30 PM">03:30 PM</option>
                        <option value="05:00 PM">05:00 PM</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-600 block mb-1">Selected Workshop Station</label>
                    <select
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-2.5 text-xs font-medium"
                    >
                      <option value="AutoTrack Flagship Hub - Gulberg III, Lahore">AutoTrack Flagship Hub - Gulberg III, Lahore</option>
                      <option value="Karachi Pitstop Workshop - DHA Phase 6, Karachi">Karachi Pitstop Workshop - DHA Phase 6, Karachi</option>
                      <option value="Capital Motor Care - F-7 Markaz, Islamabad">Capital Motor Care - F-7 Markaz, Islamabad</option>
                      <option value="Rawalpindi Auto Clinic - Bahria Town Phase 4">Rawalpindi Auto Clinic - Bahria Town Phase 4</option>
                      <option value="Doorstep Pickup at My Residence (Karachi/Lahore/Islamabad)">Doorstep Pickup at My Residence (Free in major cities)</option>
                    </select>
                  </div>
                </div>

                {/* Step 3: Contact Info */}
                <div className="space-y-4 pt-4 border-t border-slate-100">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <User className="w-4 h-4 text-purple-600" />
                    Step 3: Contact & Driver Details
                  </h4>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Your Full Name</label>
                      <input
                        type="text"
                        required
                        value={user.name}
                        onChange={(e) => setUser({ ...user, name: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-semibold text-slate-600 block mb-1">Phone Number</label>
                      <input
                        type="text"
                        required
                        value={user.phone}
                        onChange={(e) => setUser({ ...user, phone: e.target.value })}
                        className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-medium"
                      />
                    </div>
                  </div>
                </div>

                {/* Modal Footer Submit */}
                <div className="pt-4 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-xs text-slate-500 flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    No pre-payment required
                  </span>

                  <button
                    type="submit"
                    className="px-6 py-3 bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer"
                  >
                    Confirm Appointment
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

              </form>
            )}

          </div>

      </div>
    </div>
  );
}
