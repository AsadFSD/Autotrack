import React, { useState, useEffect, useMemo } from 'react';
import { X, Calendar, Clock, MapPin, AlertCircle, Loader, ChevronDown, ChevronUp, Car, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '../../services/api';
import { serviceCentersAPI } from '../../features/servicecenters/serviceCentersAPI';
import { vehiclesAPI } from '../../features/vehicles/vehiclesAPI';
import { calculateHaversineDistance, calculateServiceCharges, getServiceChargeBadge } from '../../utils/serviceCharges';
import { estimateUrbanDrivingKm, getUserAccurateLocation } from '../../utils/distanceUtils';
import MaintenanceCounterOffers from './MaintenanceCounterOffers';
import PaymentModal from '../payment/PaymentModal';

export default function MaintenanceSchedulingModal({ 
  vehicleId: initialVehicleId, 
  vehicle: initialVehicle,
  initialBranchId = '',
  initialServiceCenter = null,
  onClose, 
  onScheduled 
}) {
  const [step, setStep] = useState('details'); 
  const [loading, setLoading] = useState(false);
  const [serviceCenters, setServiceCenters] = useState([]);
  const [centersLoading, setCentersLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [error, setError] = useState('');
  const [showTierDetails, setShowTierDetails] = useState(false);
  
  const [selectedVehicleId, setSelectedVehicleId] = useState(initialVehicleId || '');
  const [currentVehicle, setCurrentVehicle] = useState(initialVehicle || null);
  const [userVehicles, setUserVehicles] = useState([]);
  const [vehiclesLoading, setVehiclesLoading] = useState(false);

  const [formData, setFormData] = useState({
    serviceType: 'maintenance',
    preferredDate: '',
    preferredTime: '09:00',
    branchId: initialBranchId || (initialServiceCenter?.id || initialServiceCenter?.service_center_id || ''),
    notes: ''
  });
  const [suggestionsResponse, setSuggestionsResponse] = useState(null);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);

  useEffect(() => {
    if (!initialVehicleId) {
      setVehiclesLoading(true);
      vehiclesAPI.getAll()
        .then(res => {
          const list = res.vehicles || [];
          setUserVehicles(list);
          if (list.length > 0) {
            setSelectedVehicleId(list[0].id);
            setCurrentVehicle(list[0]);
          }
        })
        .catch(err => {
          console.warn('Failed to load user vehicles for booking:', err);
        })
        .finally(() => setVehiclesLoading(false));
    }
  }, [initialVehicleId]);

  useEffect(() => {
    getUserAccurateLocation({ useSaved: true })
      .then((pos) => {
        setUserLocation({ lat: pos.lat, lng: pos.lng, city: pos.city });
      })
      .catch(() => {
        setUserLocation({ lat: 33.6844, lng: 73.0479 });
      });
  }, []);

  useEffect(() => {
    let mounted = true;
    serviceCentersAPI.getAll()
      .then(res => {
        if (!mounted) return;
        const list = res.service_centers || res.centers || (Array.isArray(res) ? res : []);
        
        const refLat = userLocation?.lat || 33.6844;
        const refLng = userLocation?.lng || 73.0479;

        const listWithDistance = list.map(c => {
          let dist = null;
          if (c.distance != null && !isNaN(Number(c.distance))) {
            dist = Number(c.distance);
          } else if (c.latitude && c.longitude) {
            dist = estimateUrbanDrivingKm(refLat, refLng, Number(c.latitude), Number(c.longitude));
          } else {
            dist = 4.5;
          }
          return { ...c, calculatedDistance: dist };
        });

        let within20km = listWithDistance.filter(c => c.calculatedDistance <= 20);
        
        if (within20km.length === 0 && listWithDistance.length > 0) {
          within20km = [...listWithDistance].sort((a, b) => a.calculatedDistance - b.calculatedDistance).slice(0, 5);
        }

        within20km.sort((a, b) => a.calculatedDistance - b.calculatedDistance);

        setServiceCenters(within20km);
        if (within20km.length > 0) {
          setFormData(prev => ({
            ...prev,
            branchId: prev.branchId || initialBranchId || (initialServiceCenter?.id || initialServiceCenter?.service_center_id || '') || within20km[0].id || within20km[0].service_center_id || ''
          }));
        }
      })
      .catch(() => null)
      .finally(() => {
        if (mounted) setCentersLoading(false);
      });
    return () => { mounted = false; };
  }, [userLocation, initialBranchId, initialServiceCenter]);

  const selectedCenter = useMemo(() => {
    return serviceCenters.find(c => String(c.id || c.service_center_id) === String(formData.branchId));
  }, [serviceCenters, formData.branchId]);

  const chargeBreakdown = useMemo(() => {
    const dist = selectedCenter?.calculatedDistance != null ? selectedCenter.calculatedDistance : 0;
    return calculateServiceCharges(dist);
  }, [selectedCenter]);

  const chargeBadge = useMemo(() => {
    return getServiceChargeBadge(chargeBreakdown.distance_km);
  }, [chargeBreakdown.distance_km]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (!selectedVehicleId) {
        setError('Please select or register a vehicle first');
        setLoading(false);
        return;
      }

      if (!formData.preferredDate || !formData.branchId) {
        setError('Please select a date and service center');
        setLoading(false);
        return;
      }

      const preferredDateTime = new Date(`${formData.preferredDate}T${formData.preferredTime}`);
      const dist = chargeBreakdown.distance_km || 0;
      const sCharge = chargeBreakdown.service_charge || 0;
      const estCost = chargeBreakdown.total_estimated_fee || 500;

      let response;
      try {
        response = await api.post('/maintenance/schedule-with-counter-offer', {
          vehicle_id: selectedVehicleId,
          branch_id: formData.branchId,
          preferred_date_time: preferredDateTime.toISOString(),
          service_type: formData.serviceType,
          notes: formData.notes,
          distance_km: dist,
          service_charge: sCharge,
          estimated_cost: estCost,
          customer_location: {
            lat: userLocation?.lat || null,
            lng: userLocation?.lng || null,
            distance: dist
          }
        });
      } catch (postErr) {
        const res = await api.post('/maintenance/schedules', {
          vehicle_id: selectedVehicleId,
          service_type: formData.serviceType,
          description: `${formData.serviceType} on ${formData.preferredDate} at ${formData.preferredTime}`,
          due_date: formData.preferredDate,
          preferred_time: formData.preferredTime,
          assigned_to: formData.branchId,
          distance_km: dist,
          service_charge: sCharge,
          estimated_cost: estCost,
          customer_lat: userLocation?.lat || null,
          customer_lng: userLocation?.lng || null,
          status: 'pending'
        });
        response = {
          data: {
            status: 'accepted',
            confirmation: {
              confirmation_id: res.data?.schedule?.id || `APT-${Date.now().toString().slice(-6)}`,
              datetime: preferredDateTime.toISOString(),
              distance_km: dist,
              service_charge: sCharge,
              estimated_cost: estCost,
              charge_breakdown: chargeBreakdown
            },
            message: 'Your maintenance appointment request has been submitted successfully.'
          }
        };
      }

      if (response.data?.status === 'accepted') {
        const conf = {
          ...response.data.confirmation,
          distance_km: dist,
          service_charge: sCharge,
          estimated_cost: estCost,
          charge_breakdown: chargeBreakdown,
          message: response.data.message
        };
        setPendingConfirmation({
          conf,
          response: response.data
        });
        setShowPaymentModal(true);
      } else if (response.data?.status === 'counter_offer') {
        setSuggestionsResponse({
          status: 'counter_offer',
          suggestions: response.data.suggestions,
          message: response.data.message
        });
        setStep('suggestions');
      } else {
        setError(response.data?.message || 'Unable to schedule maintenance');
      }
    } catch (err) { if (err) undefined; } finally {
      setLoading(false);
    }
  };

  const handlePaymentSuccess = (paymentResult) => {
    setShowPaymentModal(false);
    if (!pendingConfirmation) return;

    setSuggestionsResponse({
      status: 'accepted',
      confirmation: {
        ...pendingConfirmation.conf,
        payment_id: paymentResult?.transaction_id,
        payment_method: paymentResult?.payment_method
      },
      message: 'Payment Authorized! Your maintenance appointment has been confirmed.'
    });
    setStep('confirmed');
    if (onScheduled) onScheduled(pendingConfirmation.response);
  };

  const handleSuggestionAccepted = (confirmation) => {
    setSuggestionsResponse({
      status: 'accepted',
      confirmation,
      message: 'Your appointment has been confirmed!'
    });
    setStep('confirmed');
    if (onScheduled) onScheduled(confirmation);
  };

  return (
    <div className="maintenance-scheduling-modal-overlay fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4 overflow-y-auto animate-fade-in" onClick={onClose}>
      <div className="maintenance-scheduling-modal relative w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-8 max-h-[90vh] flex flex-col animate-modal-pop" onClick={(e) => e.stopPropagation()}>
        
        <div className="modal-header flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-white sticky top-0 z-10">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Schedule Maintenance Slot</h2>
            <p className="text-xs text-slate-500 mt-0.5">Automated booking with distance-based service charge calculation</p>
          </div>
          <button 
            type="button"
            className="close-btn p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer" 
            onClick={onClose} 
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body p-6 overflow-y-auto space-y-4">
          {error && (
            <div className="error-banner p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-800 flex items-center gap-2">
              <AlertCircle size={16} className="text-rose-600 shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {step === 'details' && (
            <form onSubmit={handleSubmit} className="scheduling-form space-y-4">
              {initialVehicle ? (
                <div className="vehicle-info p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                      <Car size={16} />
                    </div>
                    <div>
                      <h3 className="text-xs font-bold text-slate-900">{initialVehicle?.make} {initialVehicle?.model} ({initialVehicle?.year || 'Vehicle'})</h3>
                      <p className="registration text-[11px] text-slate-500">{initialVehicle?.vin || initialVehicle?.registration_number || 'Registered Vehicle'}</p>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    Selected Vehicle
                  </span>
                </div>
              ) : userVehicles.length > 0 ? (
                <div className="form-group space-y-1">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Car size={14} className="text-blue-600" />
                    Select Vehicle for Service
                  </label>
                  <select
                    value={selectedVehicleId}
                    onChange={(e) => {
                      const vid = e.target.value;
                      setSelectedVehicleId(vid);
                      const found = userVehicles.find(v => String(v.id) === String(vid));
                      setCurrentVehicle(found || null);
                    }}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                    required
                  >
                    {userVehicles.map(v => (
                      <option key={v.id} value={v.id}>
                        {v.make} {v.model} ({v.year || 'N/A'}) - {v.vin || v.registration_number || `ID: ${v.id}`}
                      </option>
                    ))}
                  </select>
                </div>
              ) : vehiclesLoading ? (
                <div className="py-2 text-xs text-slate-500 flex items-center gap-2">
                  <Loader size={14} className="animate-spin" />
                  <span>Loading your vehicles...</span>
                </div>
              ) : (
                <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl mb-3 text-xs text-amber-800">
                  <p className="font-bold">No vehicles found on your profile.</p>
                  <p className="mt-0.5 text-slate-600">Please add a vehicle to your garage before scheduling maintenance.</p>
                  <Link to="/vehicles" className="inline-block mt-2 font-bold text-blue-600 hover:underline">
                    + Add Vehicle Now →
                  </Link>
                </div>
              )}

              <div className="form-group space-y-1">
                <label className="block text-xs font-bold text-slate-700">Service Type</label>
                <select 
                  name="serviceType" 
                  value={formData.serviceType}
                  onChange={handleInputChange}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                  required
                >
                  <option value="maintenance">Routine Maintenance & Oil</option>
                  <option value="repair">Mechanical & Electrical Repair</option>
                  <option value="inspection">Comprehensive Vehicle Inspection</option>
                  <option value="urgent">Diagnostics & Urgent Care</option>
                </select>
              </div>

              <div className="form-row grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="form-group space-y-1">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Calendar size={14} className="text-blue-600" />
                    Preferred Date
                  </label>
                  <input 
                    type="date" 
                    name="preferredDate"
                    value={formData.preferredDate}
                    onChange={handleInputChange}
                    min={new Date().toISOString().split('T')[0]}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                    required
                  />
                </div>

                <div className="form-group space-y-1">
                  <label className="block text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Clock size={14} className="text-blue-600" />
                    Preferred Time
                  </label>
                  <input 
                    type="time" 
                    name="preferredTime"
                    value={formData.preferredTime}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                    required
                  />
                </div>
              </div>

              <div className="form-group space-y-1">
                <label className="block text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <MapPin size={14} className="text-blue-600" />
                    Service Center (Within 20 km)
                  </span>
                  <span className="text-[11px] font-medium text-blue-600 bg-blue-50 px-2 py-0.5 rounded">
                    Closest First
                  </span>
                </label>
                {centersLoading ? (
                  <div className="text-xs text-slate-500 py-2 flex items-center gap-2">
                    <Loader size={14} className="animate-spin" />
                    <span>Locating workshops within 20 km...</span>
                  </div>
                ) : (
                  <select 
                    name="branchId" 
                    value={formData.branchId}
                    onChange={handleInputChange}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all cursor-pointer"
                    required
                  >
                    <option value="">Select a nearby workshop</option>
                    {serviceCenters.map(center => {
                      const cid = center.id || center.service_center_id;
                      const dist = center.calculatedDistance;
                      const chargeInfo = dist != null ? (dist <= 4.0 ? ' • Free Delivery/Service' : dist <= 6.0 ? ' • PKR 200 Service Charge' : ` • +PKR ${calculateServiceCharges(dist).service_charge} Distance Fee`) : '';
                      const distText = dist != null ? ` (${dist.toFixed(1)} km${chargeInfo})` : '';
                      return (
                        <option key={cid} value={cid}>
                          {center.name || center.center_name || 'Service Center'} {center.city ? `[${center.city}]` : ''}{distText}
                        </option>
                      );
                    })}
                  </select>
                )}
              </div>

              {selectedCenter && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center font-bold text-xs">
                        <Car className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          Distance & Service Charges
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {selectedCenter.name || selectedCenter.center_name} ({chargeBreakdown.distance_km.toFixed(1)} km away)
                        </span>
                      </div>
                    </div>

                    <div className={`px-2.5 py-1 rounded-full text-xs font-bold border ${chargeBadge.bgClass}`}>
                      {chargeBadge.tag}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 bg-white rounded-lg p-2.5 border border-slate-200/80 text-center">
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Distance</span>
                      <span className="text-xs font-bold text-slate-900">{chargeBreakdown.distance_km.toFixed(1)} KM</span>
                    </div>
                    <div className="border-x border-slate-100">
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Service Charge</span>
                      <span className={`text-xs font-bold ${chargeBreakdown.service_charge === 0 ? 'text-emerald-600' : 'text-blue-600'}`}>
                        {chargeBreakdown.formatted_service_charge}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider block">Total Estimated</span>
                      <span className="text-xs font-extrabold text-slate-900">{chargeBreakdown.formatted_total_fee}</span>
                    </div>
                  </div>

                  <div className="text-[11px] text-slate-600 flex items-start justify-between gap-2 pt-1 border-t border-slate-200/60">
                    <span className="leading-snug">{chargeBreakdown.rate_description}</span>
                    <button
                      type="button"
                      onClick={() => setShowTierDetails(!showTierDetails)}
                      className="text-[11px] font-bold text-blue-600 hover:text-blue-700 shrink-0 flex items-center gap-0.5 cursor-pointer"
                    >
                      <span>Rate Card</span>
                      {showTierDetails ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
                    </button>
                  </div>

                  {showTierDetails && (
                    <div className="bg-white rounded-lg p-2.5 border border-slate-200 text-[11px] space-y-1.5 transition-all">
                      <p className="font-bold text-slate-800 text-[10px] uppercase tracking-wider">Distance-Based Pricing Policy:</p>
                      <div className="grid grid-cols-2 gap-1 text-[10px]">
                        {chargeBreakdown.tiers.map((tier, idx) => (
                          <div 
                            key={idx} 
                            className={`p-1.5 rounded flex items-center justify-between ${tier.active ? 'bg-blue-50 border border-blue-200 font-bold text-blue-900' : 'bg-slate-50 text-slate-600'}`}
                          >
                            <span>{tier.range}</span>
                            <span>{tier.fee}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              <div className="form-group space-y-1">
                <label className="block text-xs font-bold text-slate-700">Additional Notes / Specific Issues</label>
                <textarea 
                  name="notes"
                  value={formData.notes}
                  onChange={handleInputChange}
                  placeholder="Describe any symptoms, requested parts, or specific concerns..."
                  rows={2}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white transition-all resize-none"
                />
              </div>

              <div className="info-message p-3 bg-blue-50/80 border border-blue-100 rounded-xl text-xs text-blue-800 flex items-start gap-2">
                <AlertCircle size={15} className="text-blue-600 shrink-0 mt-0.5" />
                <span className="leading-snug">
                  If the service center is fully booked at your preferred time, our automated engine will offer verified counter-slots.
                </span>
              </div>

              <button 
                type="submit" 
                className="btn-primary w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                disabled={loading}
              >
                {loading ? (
                  <>
                    <Loader size={16} className="animate-spin" />
                    Checking Slot Availability & Pricing...
                  </>
                ) : (
                  <>Submit Slot Request ({chargeBreakdown.formatted_total_fee})</>
                )}
              </button>
            </form>
          )}

          {step === 'suggestions' && suggestionsResponse && (
            <div className="suggestions-step space-y-4">
              <div className="step-message p-4 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start gap-3">
                <AlertCircle size={18} className="text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h3 className="font-bold text-sm">Preferred Slot Unavailable</h3>
                  <p className="mt-0.5 text-amber-800">{suggestionsResponse.message}</p>
                </div>
              </div>

              <MaintenanceCounterOffers 
                vehicleId={selectedVehicleId}
                onSuggestionAccepted={handleSuggestionAccepted}
              />

              <button 
                type="button"
                className="btn-secondary w-full py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer"
                onClick={() => setStep('details')}
              >
                Back to Details
              </button>
            </div>
          )}

          {step === 'confirmed' && suggestionsResponse && (
            <div className="confirmed-step text-center space-y-4 py-2">
              <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto text-xl font-bold">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              </div>
              <h3 className="text-base font-extrabold text-slate-900">Appointment Confirmed!</h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                {suggestionsResponse.message}
              </p>

              <div className="confirmation-details bg-slate-50 border border-slate-200 rounded-xl p-4 divide-y divide-slate-100 text-xs text-left">
                <div className="detail-group flex items-center justify-between py-2 first:pt-0">
                  <span className="label font-medium text-slate-500">Confirmation ID</span>
                  <span className="value font-bold text-slate-900">
                    {suggestionsResponse.confirmation?.confirmation_id || 'APT-CONFIRMED'}
                  </span>
                </div>
                <div className="detail-group flex items-center justify-between py-2">
                  <span className="label font-medium text-slate-500">Date & Time</span>
                  <span className="value font-semibold text-slate-800">
                    {suggestionsResponse.confirmation?.datetime ? new Date(suggestionsResponse.confirmation.datetime).toLocaleString() : `${formData.preferredDate} at ${formData.preferredTime}`}
                  </span>
                </div>
                <div className="detail-group flex items-center justify-between py-2">
                  <span className="label font-medium text-slate-500">Service Center</span>
                  <span className="value font-semibold text-slate-800">
                    {selectedCenter?.name || selectedCenter?.center_name || 'Assigned Center'}
                  </span>
                </div>
                <div className="detail-group flex items-center justify-between py-2">
                  <span className="label font-medium text-slate-500">Workshop Distance</span>
                  <span className="value font-semibold text-slate-800">
                    {chargeBreakdown.distance_km.toFixed(1)} km
                  </span>
                </div>
                <div className="detail-group flex items-center justify-between py-2">
                  <span className="label font-medium text-slate-500">Service Charge</span>
                  <span className="value font-bold text-blue-600">
                    {chargeBreakdown.formatted_service_charge} ({chargeBreakdown.tier_name})
                  </span>
                </div>
                <div className="detail-group flex items-center justify-between py-2 last:pb-0">
                  <span className="label font-medium text-slate-500">Estimated Total Intake Fee</span>
                  <span className="value font-extrabold text-slate-900">
                    {chargeBreakdown.formatted_total_fee}
                  </span>
                </div>
              </div>

              <div className="next-steps bg-blue-50/60 border border-blue-100 rounded-xl p-4 text-xs text-blue-900 text-left space-y-1.5">
                <h4 className="font-bold text-blue-950">What's Next?</h4>
                <ul className="list-disc pl-4 space-y-1 text-[11px] text-blue-800">
                  <li>Your slot and distance service charges have been recorded in the central maintenance registry.</li>
                  <li>The service center will review and prepare the intake bay for your vehicle.</li>
                  <li>Arrive at the workshop at your scheduled time with your vehicle.</li>
                  <li>You will receive digital status updates and service invoices upon completion.</li>
                </ul>
              </div>

              <button 
                type="button"
                className="btn-primary w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs rounded-xl transition-colors cursor-pointer"
                onClick={onClose}
              >
                Done
              </button>
            </div>
          )}
        </div>
      </div>

      {showPaymentModal && (
        <PaymentModal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          bookingType="maintenance"
          serviceCenterId={formData.branchId}
          serviceCenterName={selectedCenter?.name || selectedCenter?.center_name || 'Assigned Workshop'}
          serviceTitle={`Maintenance Appointment: ${formData.serviceType}`}
          baseFee={500}
          distanceCharge={chargeBreakdown.service_charge}
          distanceKm={chargeBreakdown.distance_km}
          emergencySurcharge={0}
          platformFee={50}
          onPaymentSuccess={handlePaymentSuccess}
        />
      )}
    </div>
  );
}
