function haversineKm(lat1, lon1, lat2, lon2) {
  const fLat1 = parseFloat(lat1);
  const fLon1 = parseFloat(lon1);
  const fLat2 = parseFloat(lat2);
  const fLon2 = parseFloat(lon2);

  if (isNaN(fLat1) || isNaN(fLon1) || isNaN(fLat2) || isNaN(fLon2)) {
    return null;
  }

  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(fLat2 - fLat1);
  const dLon = toRad(fLon2 - fLon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(fLat1)) * Math.cos(toRad(fLat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;
  return Math.round(distance * 10) / 10;
}

module.exports = {
  haversineKm,
  calculateHaversineDistance: haversineKm
};
