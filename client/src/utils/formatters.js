export const formatCurrency = (value) => {
  const num = Number(value || 0);
  if (!Number.isFinite(num)) return 'PKR 0';
  return `PKR ${num.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
};

export const formatDate = (dateString) => {
  if (!dateString) return '—';
  try {
    if (typeof dateString === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateString.trim())) {
      const [year, month, day] = dateString.trim().split('-').map(Number);
      const d = new Date(year, month - 1, day);
      return d.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'short',
        day: 'numeric'
      });
    }
    const d = new Date(dateString);
    if (isNaN(d.getTime())) return String(dateString);
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  } catch {
    return String(dateString);
  }
};

export const formatNumber = (num) => {
  const n = Number(num || 0);
  return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
};
