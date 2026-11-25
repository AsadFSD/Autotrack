import React from 'react';
import { MapPin, Phone, Star, Clock, Calendar, Navigation, Tag } from 'lucide-react';

function Stars({ rating }) {
  const rounded = Math.round(rating);
  return (
    <span className="inline-flex items-center gap-0.5">
      {Array.from({ length: 5 }, (_, i) => (
        <Star
          key={i}
          size={13}
          className={i < rounded ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}
        />
      ))}
    </span>
  );
}

export default function ServiceCenterCard({ center, isSelected, onSelect, onReview, onViewMenu }) {
  const displayName = center.name || center.service_center_name || 'Service Center';
  const isOpen = center.availability_status === 'open' || !center.availability_status;
  const isBusy = center.availability_status === 'busy';

  const hasDistance = Number.isFinite(center.distance_km);

  const serviceList = Array.isArray(center.services) && center.services.length > 0
    ? center.services
    : (Array.isArray(center.services_menu) ? center.services_menu : []);

  const prices = serviceList
    .map(s => typeof s === 'object' ? Number(s.price) : null)
    .filter(p => p != null && !isNaN(p) && p > 0);

  const minPrice = center.minPrice || (prices.length > 0 ? Math.min(...prices) : 1200);

  return (
    <div
      onClick={() => onSelect && onSelect(center)}
      className={`group relative flex flex-col justify-between p-4 sm:p-5 rounded-2xl transition-all duration-200 cursor-pointer bg-white ${
        isSelected
          ? 'border-2 border-blue-600 shadow-md ring-2 ring-blue-100'
          : 'border border-slate-200/90 hover:border-blue-400 hover:shadow-md'
      }`}
    >
      <div>
        <div className="flex items-start justify-between gap-2 mb-2">
          <div className="min-w-0 flex-1">
            <h3 className="font-bold text-base text-slate-900 group-hover:text-blue-600 transition-colors leading-snug truncate">
              {displayName}
            </h3>
            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-1">
              <MapPin size={13} className="text-slate-400 shrink-0" />
              <span className="truncate">{center.city}{center.address ? ` · ${center.address}` : ''}</span>
            </div>
          </div>

          {hasDistance && (
            <div
              className="inline-flex items-center gap-1 shrink-0 px-2.5 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200/80"
              title={center.is_driving_route ? 'Accurate road driving distance' : 'Estimated distance'}
            >
              <Navigation size={11} className="text-blue-600" />
              <span>{center.distance_km.toFixed(1)} km</span>
              {center.driving_duration_min && (
                <span className="text-[10px] text-blue-500 font-semibold">· ~{center.driving_duration_min}m</span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center flex-wrap gap-2.5 my-2.5 text-xs">
          <div className="inline-flex items-center gap-1.5 bg-slate-50 px-2 py-0.5 rounded-lg border border-slate-100">
            <Stars rating={Number(center.rating) || 0} />
            <span className="font-semibold text-slate-700">
              {(Number(center.rating) || 0).toFixed(1)}
            </span>
            <span className="text-slate-400">
              ({center.total_reviews || 0})
            </span>
          </div>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-medium text-[11px] ${
              isOpen
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                : isBusy
                ? 'bg-amber-50 text-amber-700 border border-amber-200'
                : 'bg-slate-100 text-slate-600 border border-slate-200'
            }`}
          >
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isOpen ? 'bg-emerald-500' : isBusy ? 'bg-amber-500' : 'bg-slate-400'
              }`}
            />
            {isOpen ? 'Open Now' : isBusy ? 'High Demand' : 'Closed'}
          </span>

          {center.estimated_wait_time && (
            <div className="inline-flex items-center gap-1 text-slate-500 text-[11px]">
              <Clock size={11} className="text-slate-400" />
              <span>Wait: {center.estimated_wait_time}</span>
            </div>
          )}
        </div>

        {Array.isArray(center.specialties) && center.specialties.length > 0 && (
          <div className="flex flex-wrap gap-1.5 my-2.5">
            {center.specialties.slice(0, 3).map((spec, idx) => (
              <span
                key={typeof spec === 'object' && spec !== null ? (spec.id || spec.name || idx) : `${spec}-${idx}`}
                className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-50/70 text-blue-700 border border-blue-100"
              >
                {typeof spec === 'object' && spec !== null ? (spec.name || spec.title || '') : spec}
              </span>
            ))}
            {center.specialties.length > 3 && (
              <span className="px-1.5 py-0.5 rounded-md text-[10px] text-slate-400">
                +{center.specialties.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 my-2.5 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Tag size={13} className="text-emerald-600 shrink-0" />
            <div>
              <span className="text-[9px] text-slate-400 font-bold uppercase tracking-wider block">Service Pricing</span>
              <span className="text-xs font-black text-slate-900 font-mono">
                From PKR {Number(minPrice).toLocaleString()}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (typeof onViewMenu === 'function') {
                onViewMenu(center);
              } else if (typeof onSelect === 'function') {
                onSelect({ action: 'view_menu', center });
              }
            }}
            className="text-[11px] font-bold text-blue-600 hover:text-blue-800 bg-blue-50 hover:bg-blue-100 px-2 py-1 rounded-lg transition-colors cursor-pointer"
          >
            View Menu & Prices →
          </button>
        </div>

        <div className="flex flex-wrap gap-1 mb-3">
          {(center.services_supported || center.services || []).slice(0, 4).map((s, idx) => {
            const label = typeof s === 'object' ? s.name : s;
            return (
              <span
                key={typeof s === 'object' ? (s.id || idx) : s}
                className="px-2 py-0.5 rounded-full text-[11px] text-slate-600 bg-slate-100 border border-slate-200/60"
              >
                {label}
              </span>
            );
          })}
          {(center.services_supported || center.services || []).length > 4 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] text-slate-400 bg-slate-50">
              +{(center.services_supported || center.services || []).length - 4} more
            </span>
          )}
        </div>
      </div>

      <div className="pt-3 mt-1 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {center.phone ? (
          <a
            href={`tel:${center.phone}`}
            onClick={(e) => e.stopPropagation()}
            className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-blue-600 transition-colors"
          >
            <Phone size={12} className="text-slate-400" />
            <span className="font-medium">{center.phone}</span>
          </a>
        ) : (
          <div className="text-xs text-slate-400">Verified Partner</div>
        )}

        <div className="flex items-center gap-2">
          {onReview && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onReview(center);
              }}
              className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200"
            >
              Review
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (typeof onSelect === 'function') {
                onSelect({ action: 'request', center });
              }
            }}
            className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 transition-all shadow-xs"
          >
            <Calendar size={12} />
            <span>Book Service</span>
          </button>
        </div>
      </div>
    </div>
  );
}

