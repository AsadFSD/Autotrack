export function normalizeCity(value = '') {
  return String(value || '').trim().toLowerCase();
}

export function getCenterCity(center = {}) {
  return center.city || center.branch_city || center.branch?.city || '';
}

export function filterCentersByCity(list = [], city = '') {
  const normalizedCity = normalizeCity(city);
  if (!normalizedCity) return list;

  return (list || []).filter((center) => {
    const centerCity = normalizeCity(getCenterCity(center));
    if (!centerCity) return false; // skip centers with no city information
    // Strict equality preferred, then allow partial matches where one contains the other
    return centerCity === normalizedCity || centerCity.includes(normalizedCity) || normalizedCity.includes(centerCity);
  });
}
