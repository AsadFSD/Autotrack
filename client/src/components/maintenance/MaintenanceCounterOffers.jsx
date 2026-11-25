import React, { useState, useEffect, useCallback } from 'react';
import { ChevronDown, Clock, Check, AlertCircle } from 'lucide-react';
import api from '../../services/api';
import { calculateServiceCharges } from '../../utils/serviceCharges';

export default function MaintenanceCounterOffers({ vehicleId, onSuggestionAccepted }) {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [rejectionReason, setRejectionReason] = useState({});
  const [processingId, setProcessingId] = useState(null);

  const fetchSuggestions = useCallback(async () => {
    setLoading(true);
    try {
      const response = await api.get(`/maintenance/suggestions/${vehicleId}`);
      setSuggestions(response.data.suggestions || []);
    } catch (err) {
      console.error('Error fetching suggestions:', err);
    } finally {
      setLoading(false);
    }
  }, [vehicleId]);

  useEffect(() => {
    if (vehicleId) {
      fetchSuggestions();
    }
  }, [vehicleId, fetchSuggestions]);

  const handleAccept = async (suggestionId) => {
    setProcessingId(suggestionId);
    try {
      const response = await api.post(`/maintenance/suggestions/${suggestionId}/accept`);
      
      if (response.data.success) {
        setSuggestions(prev => prev.filter(s => s.id !== suggestionId));

        if (onSuggestionAccepted) {
          onSuggestionAccepted(response.data.confirmation);
        }
      }
    } catch (err) {
      console.error('Error accepting suggestion:', err);
      alert('Failed to accept suggestion. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  const handleReject = async (suggestionId) => {
    setProcessingId(suggestionId);
    try {
      const response = await api.post(`/maintenance/suggestions/${suggestionId}/reject`, {
        reason: rejectionReason[suggestionId] || 'User declined'
      });

      if (response.data.success) {
        setSuggestions(prev => prev.filter(s => s.id !== suggestionId));
        setRejectionReason(prev => ({ ...prev, [suggestionId]: '' }));
      }
    } catch (err) {
      console.error('Error rejecting suggestion:', err);
      alert('Failed to reject suggestion. Please try again.');
    } finally {
      setProcessingId(null);
    }
  };

  if (loading) {
    return (
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500 flex items-center justify-center gap-2">
        <span className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
        <span>Loading available alternative time slots...</span>
      </div>
    );
  }

  if (suggestions.length === 0) {
    return null;
  }

  return (
    <div className="space-y-3">
      <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
        <div className="flex items-center gap-1.5 font-bold">
          <AlertCircle size={16} className="text-amber-600 shrink-0" />
          Alternative Time Slots Available
        </div>
        <p className="mt-1 text-[11px] text-amber-800 leading-snug">
          Your preferred time is fully booked. Select from these verified alternatives with transparent distance-based pricing:
        </p>
      </div>

      <div className="space-y-2">
        {suggestions.map((suggestion) => {
          const dist = suggestion.distance || 0;
          const chargeData = calculateServiceCharges(dist);
          const isExpanded = expandedId === suggestion.id;

          return (
            <div key={suggestion.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
              <button
                type="button"
                className="w-full p-3 text-left flex items-center justify-between hover:bg-slate-50 transition-colors cursor-pointer"
                onClick={() => setExpandedId(isExpanded ? null : suggestion.id)}
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                    <Clock size={15} />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900">
                      {new Date(suggestion.dateTime).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                    <div className="text-[11px] text-slate-500 flex items-center gap-2">
                      <span>{suggestion.label}</span>
                      <span className="font-semibold text-blue-600">
                        {dist.toFixed(1)} km ({chargeData.formatted_service_charge})
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`text-[10px] font-bold px-2 py-0.5 rounded text-white ${
                    suggestion.priorityScore >= 80 ? 'bg-emerald-600' : 
                    suggestion.priorityScore >= 60 ? 'bg-amber-600' : 'bg-rose-600'
                  }`}>
                    {suggestion.priorityScore.toFixed(0)} pts
                  </span>
                  <ChevronDown 
                    size={16} 
                    className={`text-slate-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              {isExpanded && (
                <div className="p-3 bg-slate-50/70 border-t border-slate-100 text-xs space-y-3">
                  <div className="bg-white p-3 rounded-lg border border-slate-200/80 space-y-1.5">
                    <h4 className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Slot Details</h4>
                    <div className="grid grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-slate-500">Service Center:</span>
                        <div className="font-semibold text-slate-800">{suggestion.branchName}</div>
                      </div>
                      <div>
                        <span className="text-slate-500">Distance:</span>
                        <div className="font-semibold text-slate-800">{dist.toFixed(1)} km</div>
                      </div>
                      <div>
                        <span className="text-slate-500">Service Charge:</span>
                        <div className="font-semibold text-blue-600">
                          {chargeData.formatted_service_charge} ({chargeData.tier_name})
                        </div>
                      </div>
                      <div>
                        <span className="text-slate-500">Estimated Total:</span>
                        <div className="font-bold text-slate-900">{chargeData.formatted_total_fee}</div>
                      </div>
                    </div>
                  </div>

                  {suggestion.reason && (
                    <div className="text-[11px] text-slate-600 bg-white p-2.5 rounded-lg border border-slate-200/80">
                      <span className="font-bold text-slate-800">Recommendation Note: </span>
                      {suggestion.reason}
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                      onClick={() => handleAccept(suggestion.id)}
                      disabled={processingId === suggestion.id}
                    >
                      <Check size={14} />
                      {processingId === suggestion.id ? 'Confirming...' : `Accept & Book (${chargeData.formatted_total_fee})`}
                    </button>
                    
                    <button
                      type="button"
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                      onClick={() => setExpandedId(null)}
                      disabled={processingId === suggestion.id}
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-[11px] text-slate-500 flex items-center gap-2">
        <AlertCircle size={14} className="text-slate-400 shrink-0" />
        <span>Alternative slots are calculated based on bay capacity and distance-based fees. Slots expire in 24 hours.</span>
      </div>
    </div>
  );
}
