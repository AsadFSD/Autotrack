const SPECIALTY_OPTIONS = ['Engine', 'Brakes', 'Electrical', 'AC/Heating', 'Bodywork', 'Tires', 'General Maintenance'];

function normalizeSpecialty(value) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  const normalized = trimmed.toLowerCase();
  const map = {
    engine: 'Engine',
    brakes: 'Brakes',
    electrical: 'Electrical',
    'ac/heating': 'AC/Heating',
    'ac heating': 'AC/Heating',
    'ac&heating': 'AC/Heating',
    bodywork: 'Bodywork',
    tires: 'Tires',
    'general maintenance': 'General Maintenance',
    'general-maintenance': 'General Maintenance',
  };

  return map[normalized] || (SPECIALTY_OPTIONS.find((option) => option.toLowerCase() === normalized) || null);
}

function normalizeSpecialties(values) {
  if (!Array.isArray(values)) {
    if (typeof values === 'string') {
      const single = normalizeSpecialty(values);
      return single ? [single] : [];
    }
    return [];
  }

  const seen = new Set();
  return values.reduce((acc, value) => {
    const normalized = normalizeSpecialty(value);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      acc.push(normalized);
    }
    return acc;
  }, []);
}

function formatAverageRating(value, fallback = 0) {
  const numeric = typeof value === 'number' ? value : parseFloat(value);
  const safe = Number.isFinite(numeric) ? numeric : (Number.isFinite(fallback) ? fallback : 0);
  return Number((Math.round((safe + Number.EPSILON) * 10) / 10).toFixed(1));
}

function getSpecialtyFromIssue(issueText) {
  if (typeof issueText !== 'string') return null;
  const normalized = issueText.toLowerCase();

  if (normalized.includes('engine')) return 'Engine';
  if (normalized.includes('brake') || normalized.includes('brakes')) return 'Brakes';
  if (normalized.includes('electrical') || normalized.includes('battery')) return 'Electrical';
  if (normalized.includes('ac') || normalized.includes('heating') || normalized.includes('cooling')) return 'AC/Heating';
  if (normalized.includes('body') || normalized.includes('dent') || normalized.includes('paint')) return 'Bodywork';
  if (normalized.includes('tire') || normalized.includes('tyre')) return 'Tires';
  if (normalized.includes('maintenance') || normalized.includes('service') || normalized.includes('inspection')) return 'General Maintenance';

  return null;
}

module.exports = {
  SPECIALTY_OPTIONS,
  normalizeSpecialty,
  normalizeSpecialties,
  formatAverageRating,
  getSpecialtyFromIssue,
};
