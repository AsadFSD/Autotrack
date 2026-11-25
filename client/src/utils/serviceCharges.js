import { calculateHaversineDistance } from './distanceUtils';
export { calculateHaversineDistance };

export function calculateServiceCharges(distanceKm, options = {}) {
  const dist = Math.max(0, parseFloat(distanceKm) || 0);
  const baseInspectionFee = options.baseInspectionFee != null ? parseFloat(options.baseInspectionFee) : 500;

  let serviceCharge = 100;
  let tierName = 'Standard Zone (0 - 4 km)';
  let isOver4km = false;
  let rateDescription = 'Standard PKR 100 visiting & diagnostic service charge applied regardless of distance';

  if (dist <= 4.0) {
    serviceCharge = 100;
    tierName = 'Standard Zone (0 - 4 km)';
    isOver4km = false;
    rateDescription = 'Standard PKR 100 visiting/diagnostic service charge';
  } else if (dist <= 6.0) {
    serviceCharge = 200;
    tierName = 'Mid Distance (4 - 6 km)';
    isOver4km = true;
    rateDescription = 'Flat PKR 200 service charge (PKR 100 base + PKR 100 distance surge)';
  } else if (dist <= 10.0) {
    const extra = dist - 6.0;
    serviceCharge = Math.round(200 + extra * 35);
    tierName = 'Medium Distance (6 - 10 km)';
    isOver4km = true;
    rateDescription = `PKR 200 + PKR 35/km over 6 km (extra ${extra.toFixed(1)} km = +PKR ${Math.round(extra * 35)})`;
  } else if (dist <= 15.0) {
    const extra = dist - 10.0;
    serviceCharge = Math.round(340 + extra * 45);
    tierName = 'Extended Distance (10 - 15 km)';
    isOver4km = true;
    rateDescription = `PKR 340 + PKR 45/km over 10 km (extra ${extra.toFixed(1)} km = +PKR ${Math.round(extra * 45)})`;
  } else {
    const extra = dist - 15.0;
    serviceCharge = Math.round(565 + extra * 55);
    tierName = 'Far Distance (> 15 km)';
    isOver4km = true;
    rateDescription = `PKR 565 + PKR 55/km over 15 km (extra ${extra.toFixed(1)} km = +PKR ${Math.round(extra * 55)})`;
  }

  const totalEstimatedFee = Math.round(baseInspectionFee + serviceCharge);

  return {
    distance_km: dist,
    is_over_4km: isOver4km,
    service_charge: serviceCharge,
    base_inspection_fee: baseInspectionFee,
    total_estimated_fee: totalEstimatedFee,
    tier_name: tierName,
    rate_description: rateDescription,
    formatted_service_charge: `PKR ${serviceCharge.toLocaleString()}`,
    formatted_total_fee: `PKR ${totalEstimatedFee.toLocaleString()}`,
    tiers: [
      { range: '0 - 4 km', fee: 'PKR 100', active: dist <= 4.0 },
      { range: '4 - 6 km', fee: 'PKR 200', active: dist > 4.0 && dist <= 6.0 },
      { range: '6 - 10 km', fee: 'PKR 200 + 35/km', active: dist > 6.0 && dist <= 10.0 },
      { range: '10 - 15 km', fee: 'PKR 340 + 45/km', active: dist > 10.0 && dist <= 15.0 },
      { range: '> 15 km', fee: 'PKR 565 + 55/km', active: dist > 15.0 }
    ]
  };
}

export function getServiceChargeBadge(distanceKm) {
  const dist = Math.max(0, parseFloat(distanceKm) || 0);
  if (dist <= 4.0) {
    return {
      text: 'Standard Service Charge',
      price: 'PKR 100',
      bgClass: 'bg-blue-50 text-blue-700 border-blue-200',
      tag: 'PKR 100'
    };
  } else if (dist <= 6.0) {
    return {
      text: '>4km Service Charge',
      price: 'PKR 200',
      bgClass: 'bg-amber-50 text-amber-800 border-amber-200',
      tag: '+PKR 200'
    };
  } else {
    const charge = calculateServiceCharges(dist).service_charge;
    return {
      text: 'Distance Surcharge',
      price: `PKR ${charge.toLocaleString()}`,
      bgClass: 'bg-amber-50 text-amber-800 border-amber-200',
      tag: `+PKR ${charge}`
    };
  }
}
