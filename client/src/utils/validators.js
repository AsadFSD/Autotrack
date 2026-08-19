export function isEmail(value) {
  if (!value) return false;
  // simple email regex for client-side validation
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value);
}

export function isRequired(value) {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

export default { isEmail, isRequired };
