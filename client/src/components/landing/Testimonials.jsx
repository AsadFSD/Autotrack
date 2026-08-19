import React from 'react';
import { Star, Quote, CheckCircle2, Car } from 'lucide-react';

export default function Testimonials() {
  const reviews = [
    {
      id: 1,
      name: 'Usman Khan',
      location: 'Gulberg, Lahore',
      vehicle: '2022 Suzuki Cultus VXL',
      service: 'Synthetic Oil & Filter Service',
      rating: 5,
      comment: 'Booking through AutoTrack was extremely smooth. The mechanic picked up my car from my office in Gulberg III and returned it washed with a WhatsApp digital report in 2 hours. Fixed PKR rate with zero hidden costs!',
      date: '3 days ago'
    },
    {
      id: 2,
      name: 'Ayesha Malik',
      location: 'DHA Phase 5, Karachi',
      vehicle: '2021 Toyota Yaris ATIV',
      service: 'Computerized Alignment & Brakes',
      rating: 5,
      comment: 'Usually mechanic shops in Karachi charge arbitrarily. AutoTrack gave me an upfront estimate of Rs. 4,999 for my Yaris brake pad replacement. Outstanding service & OEM parts!',
      date: '1 week ago'
    },
    {
      id: 3,
      name: 'Zain Ahmed',
      location: 'F-7 Markaz, Islamabad',
      vehicle: '2023 Kia Sportage AWD',
      service: 'AC Gas Refill & General Tuning',
      rating: 5,
      comment: 'Finding a reliable workshop for a modern crossover in Islamabad used to be tough. AutoTrack connected me with a certified master workshop near Blue Area in under 5 minutes. 10/10 service!',
      date: '2 weeks ago'
    }
  ];

  return (
    <section id="reviews" className="py-16 md:py-24 relative">
      <div className="app-root">
        
          {/* Section Title */}
          <div className="text-center max-w-3xl mx-auto mb-14 space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100/80 border border-amber-200/80 backdrop-blur-sm">
              <Star className="w-3.5 h-3.5 text-amber-600 fill-amber-500" />
              4.9 / 5.0 Average Customer Rating
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              User Experience & Feedback
            </h2>
            <p className="text-base text-slate-600">
              Read verified feedback from car owners booking maintenance through our platform.
            </p>
          </div>

          {/* Reviews Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white/60 backdrop-blur-md rounded-2xl p-6 border border-white/60 shadow-sm hover:shadow-lg hover:bg-white/80 transition-all flex flex-col justify-between"
              >
                <div>
                  
                  {/* Header Rating & Quote */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-1 text-amber-400">
                      {[...Array(rev.rating)].map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-amber-400" />
                      ))}
                    </div>
                    <span className="text-xs text-slate-400">{rev.date}</span>
                  </div>

                  <p className="text-sm text-slate-700 italic leading-relaxed mb-6">
                    "{rev.comment}"
                  </p>

                </div>

                {/* User Bio Footer */}
                <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-1">
                      {rev.name}
                      <CheckCircle2 className="w-3.5 h-3.5 text-blue-600" />
                    </h4>
                    <p className="text-xs text-slate-500">{rev.location}</p>
                  </div>

                  <div className="text-right">
                    <span className="text-xs font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded-md block">
                      {rev.vehicle}
                    </span>
                    <span className="text-xs text-slate-400">{rev.service}</span>
                  </div>
                </div>

              </div>
            ))}
          </div>

      </div>
    </section>
  );
}
