import React, { useState } from 'react';
import { 
  Building2, 
  Star, 
  MapPin, 
  Clock, 
  Calendar, 
  Sparkles,
} from 'lucide-react';

const DEFAULT_CENTERS = [
  {
    id: 'sc-1',
    name: 'AutoTrack Flagship Hub - Gulberg III',
    city: 'Lahore',
    address: 'Main Boulevard, Gulberg III, Lahore',
    rating: 4.9,
    reviewsCount: 1420,
    nextSlot: 'Today, 2:30 PM',
    featured: true,
    certifiedBadge: 'Master Certified Garage',
    amenities: ['AC Customer Lounge', 'Free WiFi', 'Doorstep Pickup', '3D Alignment Bay'],
    startingPrice: 'Rs. 3,499',
    distance: '1.2 km away'
  },
  {
    id: 'sc-2',
    name: 'Karachi Pitstop Workshop - DHA Phase 6',
    city: 'Karachi',
    address: 'Khayaban-e-Ittehad, DHA Phase 6, Karachi',
    rating: 4.8,
    reviewsCount: 980,
    nextSlot: 'Today, 4:00 PM',
    featured: true,
    certifiedBadge: 'Verified Workshop',
    amenities: ['Express Pit Lane', 'Coffee Bar', 'Diagnostic Bay', 'Pick & Drop'],
    startingPrice: 'Rs. 3,499',
    distance: '2.4 km away'
  },
  {
    id: 'sc-3',
    name: 'Capital Motor Care & Diagnostics',
    city: 'Islamabad',
    address: 'F-7 Markaz, Islamabad',
    rating: 4.9,
    reviewsCount: 1120,
    nextSlot: 'Tomorrow, 9:00 AM',
    featured: true,
    certifiedBadge: 'Master Certified Garage',
    amenities: ['Complimentary Car Wash', 'WhatsApp Report', 'OBD-II Scan'],
    startingPrice: 'Rs. 3,499',
    distance: '0.8 km away'
  },
  {
    id: 'sc-4',
    name: 'Pindi Express Auto Care & Tuning',
    city: 'Rawalpindi',
    address: 'Bahria Town Phase 4, Rawalpindi',
    rating: 4.7,
    reviewsCount: 750,
    nextSlot: 'Today, 3:15 PM',
    featured: false,
    certifiedBadge: 'Verified Workshop',
    amenities: ['Fast Oil Lane', 'Suspension Bay', 'Digital Inspection'],
    startingPrice: 'Rs. 3,499',
    distance: '1.5 km away'
  }
];

export default function ServiceCenterFinder({ onOpenBooking = () => {}, centers = DEFAULT_CENTERS }) {
  const [selectedCity, setSelectedCity] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');

  const cities = ['All', 'Lahore', 'Karachi', 'Islamabad', 'Rawalpindi'];

  const filteredCenters = (centers || DEFAULT_CENTERS).filter(c => {
    const matchesCity = selectedCity === 'All' || c.city === selectedCity;
    const matchesSearch = c.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          c.address.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCity && matchesSearch;
  });

  return (
    <section id="service-centers" className="py-16 md:py-24 bg-white relative">
      <div className="app-root">
        
          {/* Section Title */}
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-10 gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-100">
                <Building2 className="w-3.5 h-3.5 text-blue-600" />
                Certified Garage Network
              </div>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Top-Rated Verified Service Centers
              </h2>
              <p className="text-base text-slate-600 max-w-xl">
                Discover verified partner workshops. Filter by city, view ratings and amenities, and schedule your appointment slot online.
              </p>
            </div>

            {/* Filter Tabs */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
              {cities.map(city => (
                <button
                  key={city}
                  onClick={() => setSelectedCity(city)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold cursor-pointer whitespace-nowrap transition-all ${
                    selectedCity === city
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {city}
                </button>
              ))}
            </div>
          </div>

          {/* Centers Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCenters.map(center => (
              <div
                key={center.id}
                className="bg-white rounded-2xl p-6 border border-slate-200 hover:border-blue-300 shadow-sm hover:shadow-xl transition-all duration-300 relative flex flex-col justify-between"
              >
                <div>
                  
                  {/* Header info */}
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded-md uppercase">
                          {center.certifiedBadge}
                        </span>
                        {center.featured && (
                          <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-amber-600" />
                            Top Rated
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-slate-900">{center.name}</h3>
                    </div>

                    {/* Rating */}
                    <div className="bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-xl text-right shrink-0">
                      <div className="flex items-center gap-1 text-amber-600 font-bold text-sm">
                        <Star className="w-3.5 h-3.5 fill-amber-500" />
                        <span>{center.rating}</span>
                      </div>
                      <span className="text-xs text-slate-500">{center.reviewsCount} reviews</span>
                    </div>
                  </div>

                  {/* Address & Distance */}
                  <p className="text-xs text-slate-500 flex items-center gap-1.5 mb-3">
                    <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <span>{center.address}</span>
                    <span className="text-slate-300">•</span>
                    <span className="font-semibold text-blue-600">{center.distance}</span>
                  </p>

                  {/* Amenities pills */}
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {center.amenities.map((a, i) => (
                      <span key={i} className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md">
                        ✓ {a}
                      </span>
                    ))}
                  </div>

                </div>

                {/* Bottom booking row */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-semibold text-slate-400 uppercase block">Earliest Slot</span>
                    <span className="text-xs font-bold text-emerald-600 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {center.nextSlot}
                    </span>
                  </div>

                  <button
                    onClick={() => onOpenBooking()}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    Book Appointment
                  </button>
                </div>

              </div>
            ))}
          </div>

      </div>
    </section>
  );
}
