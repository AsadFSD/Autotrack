const { calculateHaversineDistance } = require('./distanceUtils');

function calculateServiceCharges(distanceKmInput, options = {}) {
  const distanceKm = typeof distanceKmInput === 'number' && !isNaN(distanceKmInput)
    ? Math.max(0, distanceKmInput)
    : (parseFloat(distanceKmInput) || 0);

  const roundedDistance = Math.round(distanceKm * 10) / 10;
  const { baseInspectionFee = 500 } = options;

  let serviceCharge = 100;
  let tierKey = 'standard';
  let tierName = 'Standard Zone (0 - 4 km)';
  let tierDescription = 'Standard local radius - Flat PKR 100 visiting/diagnostic service charge';
  let isOver4km = false;

  if (roundedDistance <= 4.0) {
    serviceCharge = 100;
    tierKey = 'standard';
    tierName = 'Standard Zone (0 - 4 km)';
    tierDescription = 'Standard local radius - Flat PKR 100 visiting/diagnostic service charge';
    isOver4km = false;
  } else if (roundedDistance <= 6.0) {
    serviceCharge = 200;
    tierKey = 'tier1_4to6km';
    tierName = 'Mid Distance (4 - 6 km)';
    tierDescription = 'Flat PKR 200 service charge (PKR 100 base + PKR 100 distance surge)';
    isOver4km = true;
  } else if (roundedDistance <= 10.0) {
    const extraKm = roundedDistance - 6.0;
    serviceCharge = 200 + Math.round(extraKm * 35);
    tierKey = 'tier2_6to10km';
    tierName = 'Far Distance (6 - 10 km)';
    tierDescription = 'PKR 200 base + PKR 35/km for distance exceeding 6 km';
    isOver4km = true;
  } else if (roundedDistance <= 15.0) {
    const extraKm = roundedDistance - 10.0;
    serviceCharge = 340 + Math.round(extraKm * 45);
    tierKey = 'tier3_10to15km';
    tierName = 'Extended Distance (10 - 15 km)';
    tierDescription = 'PKR 340 base + PKR 45/km for distance exceeding 10 km';
    isOver4km = true;
  } else {
    const extraKm = roundedDistance - 15.0;
    serviceCharge = 565 + Math.round(extraKm * 55);
    tierKey = 'tier4_long_distance';
    tierName = 'Long Distance (> 15 km)';
    tierDescription = 'PKR 565 base + PKR 55/km for distance exceeding 15 km';
    isOver4km = true;
  }

  const estimatedTravelMins = roundedDistance > 0 
    ? Math.max(10, Math.round(roundedDistance * 3.2 + 8))
    : 15;

  const totalEstimate = baseInspectionFee + serviceCharge;

  return {
    distance_km: roundedDistance,
    service_charge: serviceCharge,
    is_over_4km: isOver4km,
    currency: 'PKR',
    tier_key: tierKey,
    tier_name: tierName,
    tier_description: tierDescription,
    base_inspection_fee: baseInspectionFee,
    total_estimated_fee: totalEstimate,
    estimated_travel_mins: estimatedTravelMins,
    breakdown: {
      base_visiting_fee: 100,
      distance_surge: Math.max(0, serviceCharge - 100),
      total_service_charge: serviceCharge,
      currency: 'PKR',
      pricing_rule: 'PKR 100 standard fee regardless of distance • PKR 200 (4-6 km) • Progressive +PKR 35-55/km beyond 6 km'
    }
  };
}

function enrichCenterWithCharges(center, customerLat, customerLng) {
  if (!center) return center;

  let distanceKm = null;
  if (center.distance_km != null && !isNaN(Number(center.distance_km))) {
    distanceKm = Number(center.distance_km);
  } else if (center.distance != null && !isNaN(Number(center.distance))) {
    distanceKm = Number(center.distance);
  } else if (customerLat != null && customerLng != null && center.latitude != null && center.longitude != null) {
    distanceKm = calculateHaversineDistance(customerLat, customerLng, center.latitude, center.longitude);
  }

  const charges = calculateServiceCharges(distanceKm || 0);

  return {
    ...center,
    distance_km: distanceKm != null ? distanceKm : (center.distance_km || null),
    service_charge: charges.service_charge,
    is_over_4km: charges.is_over_4km,
    distance_tier: charges.tier_name,
    service_charge_breakdown: charges
  };
}

module.exports = {
  calculateHaversineDistance,
  calculateServiceCharges,
  enrichCenterWithCharges
};
